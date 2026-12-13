import { LogOut } from 'lucide-react';
import { Button, Modal } from './ui';

type LeaveModalProps = {
  roomName: string;
  onClose: () => void;
  onConfirm: () => void;
};

export function LeaveModal({ roomName, onClose, onConfirm }: LeaveModalProps) {
  return (
    <Modal
      open
      onClose={onClose}
      title="Leave this room?"
      subtitle="Your microphone and camera will turn off, and the room will move on without you."
      width={440}
    >
      <div className="leave-copy">
        <span className="leave-icon"><LogOut size={18} /></span>
        <p><strong>{roomName}</strong> will keep going without you. You can rejoin any time with the room link.</p>
      </div>
      <div className="modal-actions">
        <Button variant="ghost" onClick={onClose}>Stay in the room</Button>
        <Button variant="danger" onClick={onConfirm}>Leave room</Button>
      </div>
    </Modal>
  );
}
