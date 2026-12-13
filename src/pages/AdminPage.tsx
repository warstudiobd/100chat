import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Crown,
  Gift,
  Layers,
  LayoutGrid,
  Lock,
  Plus,
  Settings,
  Trash2,
  ShieldCheck,
  Sparkles,
  Tags,
  Users,
} from 'lucide-react';
import { Button, Modal, Spinner } from '../components/ui';
import {
  adminClearToken,
  adminCreateItem,
  adminCreateOrganization,
  adminCreateUser,
  adminDeleteItem,
  adminDeleteOrganization,
  adminDeleteUser,
  adminGetConfig,
  adminGetMembers,
  adminGetOverview,
  adminGetOrganizations,
  adminGetSection,
  adminGetScope,
  adminGetUsers,
  adminLogin,
  adminMe,
  adminSetMemberTier,
  adminSetToken,
  adminUpdateItem,
  adminUpdateOrganization,
  adminUpdateUser,
  type AdminMember,
  type AdminOverview,
  type AdminScope,
  type AdminUser,
  type AppConfig,
  type GiftCategoryConfig,
  type OrgSection,
  type Organization,
} from '../lib/admin';
import { useHuddle } from '../App';

type SectionKey =
  | 'overview'
  | 'tabs'
  | 'categories'
  | 'giftCategories'
  | 'gifts'
  | 'tiers'
  | 'effects'
  | 'entryEffects'
  | 'users'
  | 'organizations'
  | 'members';

const NAV: Array<{ id: SectionKey; label: string; icon: typeof LayoutGrid }> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'tabs', label: 'Tabs', icon: Layers },
  { id: 'categories', label: 'Room categories', icon: Tags },
  { id: 'giftCategories', label: 'Gift categories', icon: Gift },
  { id: 'gifts', label: 'Gift shop', icon: Sparkles },
  { id: 'tiers', label: 'VIP / SVIP', icon: Crown },
  { id: 'effects', label: 'Gift effects', icon: Settings },
  { id: 'entryEffects', label: 'Entry effects', icon: ShieldCheck },
  { id: 'users', label: 'Sub-accounts', icon: Users },
  { id: 'organizations', label: 'Agencies & offices', icon: Lock },
  { id: 'members', label: 'Members & tiers', icon: Users },
];

const SECTION_LABEL: Record<SectionKey, string> = {
  overview: 'Overview',
  tabs: 'Discovery tabs',
  categories: 'Room categories',
  giftCategories: 'Gift categories',
  gifts: 'Gift shop',
  tiers: 'VIP / SVIP tiers',
  effects: 'Gift effects',
  entryEffects: 'Entry effects',
  users: 'Sub-accounts',
  organizations: 'Agencies & offices',
  members: 'Members & tiers',
};

type ModalState = {
  kind: 'config' | 'user' | 'organization';
  section?: SectionKey;
  item?: Record<string, unknown>;
};

function FormRow({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="form-field">
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

function OptionSelect({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
}) {
  return (
    <select className="select-input" value={value} onChange={(event) => onChange(event.target.value)}>
      {placeholder ? <option value="">{placeholder}</option> : null}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

function ConfigModal({
  section,
  initial,
  config,
  onClose,
  onSave,
}: {
  section: SectionKey;
  initial?: Record<string, unknown>;
  config: AppConfig | null;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const isEdit = Boolean(initial);
  const [draft, setDraft] = useState<Record<string, unknown>>(() => ({
    id: '',
    name: '',
    label: '',
    description: '',
    icon: '',
    color: '',
    order: 0,
    enabled: true,
    subcategories: [],
    cost: 0,
    category: '',
    effect: '',
    badge: '',
    price: 0,
    benefits: [],
    type: 'burst',
    json: '{}',
    ...(initial ?? {}),
  }));
  const [subRows, setSubRows] = useState<Array<{ id: string; name: string }>>(
    Array.isArray(draft.subcategories) ? (draft.subcategories as Array<{ id: string; name: string }>) : [],
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (key: string, value: unknown) => setDraft((previous) => ({ ...previous, [key]: value }));

  const addSub = () => setSubRows((rows) => [...rows, { id: '', name: '' }]);
  const updateSub = (index: number, patch: Partial<{ id: string; name: string }>) =>
    setSubRows((rows) => rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  const removeSub = (index: number) => setSubRows((rows) => rows.filter((_, rowIndex) => rowIndex !== index));

  const submit = async () => {
    setError('');
    setSaving(true);
    try {
      const payload: Record<string, unknown> = { ...draft };
      if (section === 'tabs') {
        payload.label = draft.label;
        delete payload.name;
      }
      if (section === 'categories') {
        payload.subcategories = subRows
          .filter((row) => row.name.trim())
          .map((row, index) => ({ id: row.id.trim() || `sub-${index + 1}`, name: row.name.trim() }));
      }
      if (section === 'tiers' && Array.isArray(draft.benefits)) {
        payload.benefits = (draft.benefits as string[]).filter((benefit) => benefit.trim());
      }
      if (section === 'effects' || section === 'entryEffects') {
        try {
          payload.json = JSON.parse(String(draft.json || '{}'));
        } catch {
          setError('Effect JSON is not valid.');
          setSaving(false);
          return;
        }
      }
      if (!isEdit && !String(payload.id ?? '').trim()) {
        setError('Give the item an id (lowercase, dashes allowed).');
        setSaving(false);
        return;
      }
      await onSave(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const hasSubcategories = section === 'categories';
  const isGift = section === 'gifts';
  const isTier = section === 'tiers';
  const isEffect = section === 'effects' || section === 'entryEffects';

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? 'Edit item' : `New ${SECTION_LABEL[section] ?? 'item'}`}
      subtitle="Changes are applied immediately — the app reads this catalogue from the backend."
      width={620}
    >
      <div className="form-stack">
        {!isEdit && (
          <FormRow label="Id" hint="Lowercase letters, numbers, dots, dashes or underscores.">
            <input className="text-input" value={String(draft.id ?? '')} onChange={(event) => set('id', event.target.value)} placeholder="e.g. podcasts" />
          </FormRow>
        )}
        <FormRow label={section === 'tabs' ? 'Label' : 'Name'}>
          <input className="text-input" value={String(section === 'tabs' ? draft.label : draft.name ?? '')} onChange={(event) => set(section === 'tabs' ? 'label' : 'name', event.target.value)} placeholder="Display name" />
        </FormRow>
        {section === 'categories' && (
          <FormRow label="Description">
            <input className="text-input" value={String(draft.description ?? '')} onChange={(event) => set('description', event.target.value)} placeholder="One line about the mood" />
          </FormRow>
        )}
        {section === 'categories' && (
          <FormRow label="Subcategories" hint="Optional filters inside the category.">
            <div className="subcategory-editor">
              {subRows.map((row, index) => (
                <div className="subcategory-editor-row" key={index}>
                  <input className="text-input" value={row.id} onChange={(event) => updateSub(index, { id: event.target.value })} placeholder="id" />
                  <input className="text-input" value={row.name} onChange={(event) => updateSub(index, { name: event.target.value })} placeholder="Label" />
                  <button type="button" className="icon-button" onClick={() => removeSub(index)} aria-label="Remove subcategory">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn-ghost btn-sm" onClick={addSub}>
                <Plus size={12} /> Add subcategory
              </button>
            </div>
          </FormRow>
        )}
        {section === 'tabs' && (
          <>
            <FormRow label="Icon">
              <input className="text-input" value={String(draft.icon ?? '')} onChange={(event) => set('icon', event.target.value)} placeholder="e.g. music, chat, gamepad" />
            </FormRow>
            <FormRow label="Enabled">
              <label className="check-row">
                <input type="checkbox" checked={Boolean(draft.enabled)} onChange={(event) => set('enabled', event.target.checked)} />
                Show this tab in the discovery row
              </label>
            </FormRow>
            <FormRow label="Order">
              <input className="text-input" type="number" value={Number(draft.order ?? 0)} onChange={(event) => set('order', Number(event.target.value))} />
            </FormRow>
          </>
        )}
        {section === 'categories' && (
          <>
            <FormRow label="Icon">
              <input className="text-input" value={String(draft.icon ?? '')} onChange={(event) => set('icon', event.target.value)} placeholder="Emoji or icon key" />
            </FormRow>
            <FormRow label="Accent">
              <input className="text-input" value={String(draft.color ?? '')} onChange={(event) => set('color', event.target.value)} placeholder="#C8FF4D" />
            </FormRow>
          </>
        )}
        {isGift && (
          <>
            <FormRow label="Cost">
              <input className="text-input" type="number" min={0} value={Number(draft.cost ?? 0)} onChange={(event) => set('cost', Number(event.target.value))} />
            </FormRow>
            <FormRow label="Category">
              <OptionSelect
                value={String(draft.category ?? '')}
                onChange={(value) => set('category', value)}
                options={(config?.giftCategories ?? []).map((category) => ({ value: category.id, label: category.name }))}
                placeholder="Pick a category"
              />
            </FormRow>
            <FormRow label="Effect">
              <OptionSelect
                value={String(draft.effect ?? '')}
                onChange={(value) => set('effect', value)}
                options={(config?.effects ?? []).map((effect) => ({ value: effect.id, label: effect.name }))}
                placeholder="Any effect"
              />
            </FormRow>
          </>
        )}
        {isTier && (
          <>
            <FormRow label="Badge">
              <input className="text-input" value={String(draft.badge ?? '')} onChange={(event) => set('badge', event.target.value)} placeholder="e.g. ⭐" />
            </FormRow>
            <FormRow label="Accent">
              <input className="text-input" value={String(draft.color ?? '')} onChange={(event) => set('color', event.target.value)} placeholder="#FFD166" />
            </FormRow>
            <FormRow label="Order">
              <input className="text-input" type="number" value={Number(draft.order ?? 0)} onChange={(event) => set('order', Number(event.target.value))} />
            </FormRow>
            <FormRow label="Price (coins)">
              <input className="text-input" type="number" min={0} value={Number(draft.price ?? 0)} onChange={(event) => set('price', Number(event.target.value))} />
            </FormRow>
            <FormRow label="Benefits" hint="One per line.">
              <textarea className="text-area" rows={3} value={(draft.benefits as string[])?.join('\n') ?? ''} onChange={(event) => set('benefits', event.target.value.split('\n'))} />
            </FormRow>
          </>
        )}
        {isEffect && (
          <>
            <FormRow label="Effect type">
              <OptionSelect
                value={String(draft.type ?? 'burst')}
                onChange={(value) => set('type', value)}
                options={[
                  { value: 'burst', label: 'Burst' },
                  { value: 'float', label: 'Floating' },
                  { value: 'glow', label: 'Glow' },
                ]}
              />
            </FormRow>
            <FormRow label="Effect JSON" hint="Animation parameters used by the client renderer.">
              <textarea className="text-area mono" rows={5} value={String(draft.json ?? '{}')} onChange={(event) => set('json', event.target.value)} />
            </FormRow>
          </>
        )}
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="modal-actions">
        <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="primary" onClick={submit} disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create item'}
        </Button>
      </div>
    </Modal>
  );
}

function UserModal({
  initial,
  orgs,
  onClose,
  onSave,
}: {
  initial?: AdminUser;
  orgs: OrgSection[];
  onClose: () => void;
  onSave: (payload: Record<string, unknown>, isEdit: boolean) => Promise<void>;
}) {
  const isEdit = Boolean(initial);
  const [email, setEmail] = useState(initial?.email ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [role, setRole] = useState(initial?.role ?? 'agency');
  const [password, setPassword] = useState('');
  const [orgId, setOrgId] = useState(initial?.orgId ?? '');
  const [error, setError] = useState('');

  const orgType = role === 'super' ? null : role;
  const orgOptions = (orgs.find((section) => section.type === orgType)?.items ?? []).map((org) => ({
    value: org.id,
    label: org.name,
  }));

  const submit = async () => {
    if (!isEdit && !password) {
      setError('New accounts need a password.');
      return;
    }
    try {
      await onSave({ email, name, role, password: isEdit ? undefined : password, orgId: role === 'super' ? null : orgId }, isEdit);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? 'Edit sub-account' : 'New sub-account'}
      subtitle="Agency managers, coin sellers and office managers sign in with their own credentials."
      width={520}
    >
      <FormRow label="Email">
        <input className="text-input" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@agency.com" />
      </FormRow>
      <FormRow label="Display name">
        <input className="text-input" value={name} onChange={(event) => setName(event.target.value)} placeholder="Full name" />
      </FormRow>
      <FormRow label="Role">
        <OptionSelect
          value={role}
          onChange={(value) => {
            setRole(value);
            setOrgId('');
          }}
          options={[
            { value: 'agency', label: 'Agency manager' },
            { value: 'seller', label: 'Coin seller' },
            { value: 'office', label: 'Office manager' },
          ]}
        />
      </FormRow>
      {role !== 'super' && (
        <FormRow label="Organization">
          <OptionSelect value={orgId} onChange={setOrgId} options={orgOptions} placeholder="Pick an agency, seller or office" />
        </FormRow>
      )}
      {!isEdit && (
        <FormRow label="Password" hint="At least 6 characters.">
          <input className="text-input" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </FormRow>
      )}
      {error && <p className="form-error">{error}</p>}
      <div className="modal-actions">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={submit}>
          {isEdit ? 'Save account' : 'Create account'}
        </Button>
      </div>
    </Modal>
  );
}

function OrganizationModal({
  initial,
  onClose,
  onSave,
}: {
  initial?: Organization;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>, isEdit: boolean) => Promise<void>;
}) {
  const isEdit = Boolean(initial);
  const [type, setType] = useState(initial ? (Object.keys({ agency: 1, seller: 1, office: 1 }) as string[])[0] : 'agency');
  const [name, setName] = useState(initial?.name ?? '');
  const [region, setRegion] = useState(initial?.region ?? '');
  const [contact, setContact] = useState(initial?.contact ?? '');
  const [error, setError] = useState('');

  const submit = async () => {
    if (!name.trim()) {
      setError('Give the organization a name.');
      return;
    }
    try {
      await onSave({ type, name, region, contact }, isEdit);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    }
  };

  return (
    <Modal open onClose={onClose} title={isEdit ? 'Edit organization' : 'New organization'} width={480}>
      <FormRow label="Type">
        <OptionSelect
          value={type}
          onChange={setType}
          options={[
            { value: 'agency', label: 'Agency' },
            { value: 'seller', label: 'Coin seller' },
            { value: 'office', label: 'Office' },
          ]}
        />
      </FormRow>
      <FormRow label="Name">
        <input className="text-input" value={name} onChange={(event) => setName(event.target.value)} />
      </FormRow>
      <FormRow label="Region">
        <input className="text-input" value={region} onChange={(event) => setRegion(event.target.value)} placeholder="e.g. Chittagong" />
      </FormRow>
      <FormRow label="Contact">
        <input className="text-input" value={contact} onChange={(event) => setContact(event.target.value)} placeholder="email or handle" />
      </FormRow>
      {error && <p className="form-error">{error}</p>}
      <div className="modal-actions">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={submit}>{isEdit ? 'Save organization' : 'Create organization'}</Button>
      </div>
    </Modal>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="admin-stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function AdminPage() {
  const { pushToast } = useHuddle();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [section, setSection] = useState<SectionKey>('overview');
  const [items, setItems] = useState<Record<string, unknown[]>>({});
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [scope, setScope] = useState<AdminScope | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [orgs, setOrgs] = useState<OrgSection[]>([]);
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const session = await adminMe();
        if (!alive) return;
        setUser(session.user);
      } catch {
        if (!alive) return;
        adminClearToken();
        setUser(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    const load = async () => {
      setError('');
      try {
        const [nextConfig, nextOverview, nextScope] = await Promise.all([
          adminGetConfig(),
          adminGetOverview(),
          adminGetScope(),
        ]);
        if (!alive) return;
        setConfig(nextConfig);
        setOverview(nextOverview);
        setScope(nextScope);
        if (section === 'users') setUsers(await adminGetUsers());
        if (section === 'organizations') setOrgs(await adminGetOrganizations());
        if (section === 'members') setMembers(await adminGetMembers());
        if (section !== 'overview' && section !== 'users' && section !== 'organizations' && section !== 'members') {
          const nextItems = await adminGetSection(section);
          setItems((previous) => ({ ...previous, [section]: nextItems }));
        }
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : 'Could not load admin data.');
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, [user, section]);

  const sectionItems = (key: SectionKey) => items[key] ?? [];

  const refreshSection = async (key: SectionKey) => {
    try {
      const next = await adminGetSection(key);
      setItems((previous) => ({ ...previous, [key]: next }));
    } catch {
      // The next section switch reloads the list.
    }
  };

  const runAction = async (action: () => Promise<unknown>, successMessage: string) => {
    setBusy(true);
    setError('');
    try {
      await action();
      setNotice(successMessage);
      setModal(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await adminSetToken(null);
    setUser(null);
    setNotice('');
    setError('');
  };

  if (loading) {
    return (
      <div className="admin-page">
        <div className="admin-loading"><Spinner /> Opening the admin console…</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="admin-page">
        <div className="admin-login">
          <span className="eyebrow eyebrow--quiet">Admin console</span>
          <h1>Backend control panel</h1>
          <p>Manage tabs, categories, the gift shop, tiers, effects and sub-accounts. Every change is served to the app immediately.</p>
          <form
            className="login-card"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              void (async () => {
                setBusy(true);
                setError('');
                try {
                  const session = await adminLogin(String(data.get('email') ?? ''), String(data.get('password') ?? ''));
                  adminSetToken(session.token);
                  setUser(session.user);
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Sign in failed.');
                } finally {
                  setBusy(false);
                }
              })();
            }}
          >
            <FormRow label="Email">
              <input className="text-input" name="email" value="admin@lol.chat" placeholder="admin@lol.chat" autoComplete="username" />
            </FormRow>
            <FormRow label="Password">
              <input className="text-input" name="password" type="password" placeholder="••••••••" autoComplete="current-password" />
            </FormRow>
            {error && <p className="form-error">{error}</p>}
            <Button variant="primary" type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
            <p className="admin-hint">Demo super admin: admin@lol.chat / admin1234 — override with ADMIN_EMAIL and ADMIN_PASSWORD.</p>
          </form>
        </div>
      </div>
    );
  }

  const counts = overview?.counts ?? {};

  return (
    <div className="admin-page">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="brand-mark brand-mark--sm" />
          <div>
            <strong>lol</strong>
            <span>admin console</span>
          </div>
        </div>
        <nav className="admin-nav">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`admin-nav-item ${section === item.id ? 'is-active' : ''}`}
                onClick={() => setSection(item.id)}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="admin-sidebar-foot">
          <span className="admin-user-chip">{user.name}</span>
          <span className="admin-role-chip">{user.roleLabel}</span>
          <button type="button" className="admin-signout" onClick={() => void logout()}>
            Sign out
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-header">
          <div>
            <span className="eyebrow eyebrow--quiet">Backend-owned configuration</span>
            <h1>{SECTION_LABEL[section]}</h1>
            <p className="admin-subtitle">
              {section === 'overview'
                ? 'A snapshot of accounts, organizations and catalogue size.'
                : 'Edits are written to the in-memory store and served to the app on the next request.'}
            </p>
          </div>
          <div className="admin-header-actions">
            {user.role !== 'super' && <span className="admin-scope-chip">Scoped · {user.roleLabel}</span>}
            <Button variant="ghost" size="sm" onClick={() => void logout()}>Sign out</Button>
          </div>
        </header>

        {error && <p className="form-error">{error}</p>}
        {notice && <p className="admin-notice">{notice}</p>}

        {section === 'overview' && (
          <div className="admin-overview">
            <div className="admin-stats">
              <Stat label="Sub-accounts" value={counts.users ?? 0} />
              <Stat label="Super admins" value={counts.superAdmins ?? 0} />
              <Stat label="Agencies" value={counts.agencies ?? 0} />
              <Stat label="Coin sellers" value={counts.sellers ?? 0} />
              <Stat label="Offices" value={counts.offices ?? 0} />
              <Stat label="Rooms" value={counts.rooms ?? 0} />
              <Stat label="Categories" value={counts.categories ?? 0} />
              <Stat label="Gifts" value={counts.gifts ?? 0} />
              <Stat label="Tiers" value={counts.tiers ?? 0} />
            </div>
            <div className="admin-overview-panel">
              <h2>Your scope</h2>
              <p className="admin-muted">{user.roleLabel}</p>
              {scope?.org ? (
                <div className="admin-scope-card">
                  <strong>{scope.org.name}</strong>
                  <span>{scope.org.region ?? scope.org.type ?? 'Organization'}</span>
                  {scope.org.contact ? <span>{scope.org.contact}</span> : null}
                </div>
              ) : (
                <p className="admin-muted">Super admins manage every organization and catalogue section.</p>
              )}
              {scope?.members?.length ? (
                <>
                  <h3>Agency members</h3>
                  <ul className="admin-member-list">
                    {scope.members.map((member) => (
                      <li key={member.id}>
                        <strong>{member.name}</strong>
                        <span>{member.roleLabel}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
          </div>
        )}

        {section === 'tabs' && (
          <ConfigSection
            sectionKey="tabs"
            columns={['Tab', 'Icon', 'Order', '']}
            items={sectionItems('tabs')}
            config={config}
            onAdd={() => setModal({ kind: 'config', section: 'tabs' })}
            onDelete={(item) => void runAction(() => adminDeleteItem('tabs', String(item.id)), 'Tab removed.').then(() => refreshSection('tabs'))}
            renderRow={(item) => (
              <tr key={String(item.id)}>
                <td>
                  <strong>{String(item.label ?? item.name)}</strong>
                  {item.enabled === false ? <span className="admin-tag">hidden</span> : null}
                </td>
                <td>{String(item.icon ?? '—')}</td>
                <td>{Number(item.order ?? 0)}</td>
                <td className="admin-row-actions">
                  <button type="button" className="mini-button" onClick={() => setModal({ kind: 'config', section: 'tabs', item })}>Edit</button>
                  <button type="button" className="mini-button mini-button--danger" onClick={() => void runAction(() => adminDeleteItem('tabs', String(item.id)), 'Tab removed.')}>Delete</button>
                </td>
              </tr>
            )}
          />
        )}

        {section === 'categories' && (
          <ConfigSection
            sectionKey="categories"
            columns={['Category', 'Icon', 'Accent', 'Subs', '']}
            items={sectionItems('categories')}
            config={config}
            onAdd={() => setModal({ kind: 'config', section: 'categories' })}
            onDelete={(item) => void runAction(() => adminDeleteItem('categories', String(item.id)), 'Category removed.').then(() => refreshSection('categories'))}
            renderRow={(item) => (
              <tr key={String(item.id)}>
                <td>
                  <strong>{String(item.name)}</strong>
                  <span className="admin-sub">{String(item.description ?? '')}</span>
                </td>
                <td>{String(item.icon ?? '—')}</td>
                <td>{String(item.color ?? '—')}</td>
                <td>{Array.isArray(item.subcategories) ? item.subcategories.length : 0}</td>
                <td className="admin-row-actions">
                  <button type="button" className="mini-button" onClick={() => setModal({ kind: 'config', section: 'categories', item })}>Edit</button>
                  <button type="button" className="mini-button mini-button--danger" onClick={() => void runAction(() => adminDeleteItem('categories', String(item.id)), 'Category removed.')}>Delete</button>
                </td>
              </tr>
            )}
          />
        )}

        {section === 'giftCategories' && (
          <ConfigSection
            sectionKey="giftCategories"
            columns={['Category', 'Icon', 'Order', '']}
            items={sectionItems('giftCategories')}
            config={config}
            onAdd={() => setModal({ kind: 'config', section: 'giftCategories' })}
            onDelete={(item) => void runAction(() => adminDeleteItem('giftCategories', String(item.id)), 'Gift category removed.').then(() => refreshSection('giftCategories'))}
            renderRow={(item) => (
              <tr key={String(item.id)}>
                <td><strong>{String(item.name)}</strong></td>
                <td>{String(item.icon ?? '—')}</td>
                <td>{Number(item.order ?? 0)}</td>
                <td className="admin-row-actions">
                  <button type="button" className="mini-button" onClick={() => setModal({ kind: 'config', section: 'giftCategories', item })}>Edit</button>
                  <button type="button" className="mini-button mini-button--danger" onClick={() => void runAction(() => adminDeleteItem('giftCategories', String(item.id)), 'Gift category removed.')}>Delete</button>
                </td>
              </tr>
            )}
          />
        )}

        {section === 'gifts' && (
          <ConfigSection
            sectionKey="gifts"
            columns={['Gift', 'Cost', 'Category', 'Effect', '']}
            items={sectionItems('gifts')}
            config={config}
            onAdd={() => setModal({ kind: 'config', section: 'gifts' })}
            onDelete={(item) => void runAction(() => adminDeleteItem('gifts', String(item.id)), 'Gift removed.').then(() => refreshSection('gifts'))}
            renderRow={(item) => (
              <tr key={String(item.id)}>
                <td><strong>{String(item.emoji ?? '')} {String(item.name)}</strong></td>
                <td>{Number(item.cost ?? 0)}</td>
                <td>{String(item.category ?? '—')}</td>
                <td>{String(item.effect ?? '—')}</td>
                <td className="admin-row-actions">
                  <button type="button" className="mini-button" onClick={() => setModal({ kind: 'config', section: 'gifts', item })}>Edit</button>
                  <button type="button" className="mini-button mini-button--danger" onClick={() => void runAction(() => adminDeleteItem('gifts', String(item.id)), 'Gift removed.')}>Delete</button>
                </td>
              </tr>
            )}
          />
        )}

        {section === 'tiers' && (
          <ConfigSection
            sectionKey="tiers"
            columns={['Tier', 'Price', 'Order', 'Benefits', '']}
            items={sectionItems('tiers')}
            config={config}
            onAdd={() => setModal({ kind: 'config', section: 'tiers' })}
            onDelete={(item) => void runAction(() => adminDeleteItem('tiers', String(item.id)), 'Tier removed.').then(() => refreshSection('tiers'))}
            renderRow={(item) => (
              <tr key={String(item.id)}>
                <td><strong>{String(item.badge ?? '')} {String(item.name)}</strong></td>
                <td>{Number(item.price ?? 0)}</td>
                <td>{Number(item.order ?? 0)}</td>
                <td>{Array.isArray(item.benefits) ? item.benefits.length : 0}</td>
                <td className="admin-row-actions">
                  <button type="button" className="mini-button" onClick={() => setModal({ kind: 'config', section: 'tiers', item })}>Edit</button>
                  <button type="button" className="mini-button mini-button--danger" onClick={() => void runAction(() => adminDeleteItem('tiers', String(item.id)), 'Tier removed.')}>Delete</button>
                </td>
              </tr>
            )}
          />
        )}

        {(section === 'effects' || section === 'entryEffects') && (
          <ConfigSection
            sectionKey={section}
            columns={['Effect', 'Type / JSON', '']}
            items={sectionItems(section)}
            config={config}
            onAdd={() => setModal({ kind: 'config', section })}
            onDelete={(item) => void runAction(() => adminDeleteItem(section, String(item.id)), 'Effect removed.').then(() => refreshSection(section))}
            renderRow={(item) => (
              <tr key={String(item.id)}>
                <td><strong>{String(item.name)}</strong><span className="admin-sub">{String(item.type)}</span></td>
                <td className="admin-mono">{JSON.stringify(item.json ?? {}).slice(0, 90)}</td>
                <td className="admin-row-actions">
                  <button type="button" className="mini-button" onClick={() => setModal({ kind: 'config', section, item })}>Edit</button>
                  <button type="button" className="mini-button mini-button--danger" onClick={() => void runAction(() => adminDeleteItem(section, String(item.id)), 'Effect removed.')}>Delete</button>
                </td>
              </tr>
            )}
          />
        )}

        {section === 'users' && (
          <section className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <h2>Sub-accounts</h2>
                <p className="admin-muted">Agency managers, coin sellers and office managers get scoped access.</p>
              </div>
              <Button variant="primary" size="sm" onClick={() => setModal({ kind: 'user' })}>
                <Plus size={12} /> New account
              </Button>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Name</th><th>Email</th><th>Role</th><th>Organization</th><th /></tr>
                </thead>
                <tbody>
                  {users.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.name}</strong></td>
                      <td className="admin-mono">{item.email}</td>
                      <td><span className="admin-tag">{item.roleLabel ?? item.role}</span></td>
                      <td>{orgName(orgs, item)}</td>
                      <td className="admin-row-actions">
                        <button type="button" className="mini-button" onClick={() => setModal({ kind: 'user', item: item as unknown as Record<string, unknown> })}>Edit</button>
                        <button
                          type="button"
                          className="mini-button mini-button--danger"
                          onClick={() => void runAction(() => adminDeleteUser(item.id), 'Account removed.')}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {section === 'organizations' && (
          <section className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <h2>Agencies, sellers & offices</h2>
                <p className="admin-muted">Create the organizations that sub-accounts belong to.</p>
              </div>
              <Button variant="primary" size="sm" onClick={() => setModal({ kind: 'organization' })}>
                <Plus size={12} /> New organization
              </Button>
            </div>
            <div className="admin-org-grid">
              {orgs.map((group) => (
                <div className="admin-org-card" key={group.type}>
                  <div className="admin-org-head">
                    <h3>{group.type}</h3>
                    <span>{group.items.length}</span>
                  </div>
                  {group.items.length === 0 ? (
                    <p className="admin-muted">No {group.type}s yet.</p>
                  ) : (
                    <ul className="admin-org-list">
                      {group.items.map((org) => (
                        <li key={org.id}>
                          <div>
                            <strong>{org.name}</strong>
                            <span>{org.region ?? org.contact ?? '—'}</span>
                          </div>
                          <div className="admin-row-actions">
                            <button type="button" className="mini-button" onClick={() => setModal({ kind: 'organization', item: org as unknown as Record<string, unknown> })}>Edit</button>
                            <button
                              type="button"
                              className="mini-button mini-button--danger"
                              onClick={() => void runAction(() => adminDeleteOrganization(group.type, org.id), 'Organization removed.')}
                            >
                              Delete
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {section === 'members' && (
          <section className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <h2>Members & tiers</h2>
                <p className="admin-muted">Assign VIP or SVIP badges to guest accounts.</p>
              </div>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Member</th><th>Coins</th><th>Gifts</th><th>Rooms</th><th>Tier</th></tr>
                </thead>
                <tbody>
                  {members.map((member) => (
                    <tr key={member.userId}>
                      <td className="admin-mono">{member.userId}</td>
                      <td>{member.coins}</td>
                      <td>{member.giftsReceived}</td>
                      <td>{member.roomsJoined}</td>
                      <td>
                        <select
                          className="select-input"
                          value={member.tierId ?? 'normal'}
                          onChange={(event) => void runAction(() => adminSetMemberTier(member.userId, event.target.value), 'Tier updated.')}
                        >
                          {(config?.tiers ?? []).map((tier) => (
                            <option key={tier.id} value={tier.id}>{tier.badge} {tier.name}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {modal?.kind === 'config' && modal.section && (
        <ConfigModal
          section={modal.section}
          initial={modal.item}
          config={config}
          onClose={() => setModal(null)}
          onSave={async (payload) => {
            if (modal.item) {
              await adminUpdateItem(modal.section as string, String(modal.item.id), payload);
              setNotice('Changes saved.');
            } else {
              await adminCreateItem(modal.section as string, payload);
              setNotice('Item created.');
            }
            if (modal.section) void refreshSection(modal.section);
          }}
        />
      )}

      {modal?.kind === 'user' && (
        <UserModal
          initial={modal.item ? (modal.item as unknown as AdminUser) : undefined}
          orgs={orgs}
          onClose={() => setModal(null)}
          onSave={async (payload, isEdit) => {
            if (isEdit) {
              await adminUpdateUser(String(modal.item?.id), payload);
              setNotice('Account updated.');
            } else {
              await adminCreateUser(payload as unknown as Parameters<typeof adminCreateUser>[0]);
              setNotice('Account created.');
            }
          }}
        />
      )}

      {modal?.kind === 'organization' && (
        <OrganizationModal
          initial={modal.item ? (modal.item as unknown as Organization) : undefined}
          onClose={() => setModal(null)}
          onSave={async (payload, isEdit) => {
            if (isEdit) {
              const type = String(payload.type);
              await adminUpdateOrganization(type, String(modal.item?.id), payload);
              setNotice('Organization updated.');
            } else {
              await adminCreateOrganization(payload as unknown as Parameters<typeof adminCreateOrganization>[0]);
              setNotice('Organization created.');
            }
          }}
        />
      )}
    </div>
  );
}

function orgName(orgs: OrgSection[], user: AdminUser) {
  if (!user.orgId) return '—';
  for (const group of orgs) {
    const match = group.items.find((org) => org.id === user.orgId);
    if (match) return match.name;
  }
  return user.orgId;
}

function ConfigSection({
  sectionKey,
  columns,
  items,
  config,
  onAdd,
  onDelete,
  renderRow,
}: {
  sectionKey: string;
  columns: string[];
  items: unknown[];
  config: AppConfig | null;
  onAdd: () => void;
  onDelete: (item: Record<string, unknown>) => void;
  renderRow: (item: Record<string, unknown>) => ReactNode;
}) {
  return (
    <section className="admin-panel">
      <div className="admin-panel-head">
        <div>
          <h2>{SECTION_LABEL[sectionKey as SectionKey] ?? sectionKey}</h2>
          <p className="admin-muted">
            {items.length} {items.length === 1 ? 'item' : 'items'} · changes apply immediately
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={onAdd}>
          <Plus size={12} /> Add
        </Button>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              {columns.map((column, index) => <th key={`${sectionKey}-${index}`}>{column}</th>)}
            </tr>
          </thead>
          <tbody>{items.map((item) => renderRow(item as Record<string, unknown>))}</tbody>
        </table>
      </div>
      {config && sectionKey === 'gifts' && (
        <p className="admin-muted admin-footnote">Gift costs are deducted from the sender's coins; every recipient gets a small coin thank-you.</p>
      )}
    </section>
  );
}
