-- =====================================================================
-- F111 iGaming clone — seed data
-- Mirrors src/lib/data.ts so the catalogue matches the seed used in dev.
-- =====================================================================

insert into public.categories (key, code, name_bn, name_en, icon, sort_order) values
  ('best',     'rm',   'সেরা',       'Best',       'rm',    1),
  ('slots',    'dz',   'স্লট',       'Slots',      'dz',    2),
  ('mini',     'qkl',  'মিনি গেমস',  'Mini Games', 'qkl',   3),
  ('sports',   'ty',   'খেলাধুলা',   'Sports',     'ty',    4),
  ('live',     'zr',   'লাইভ',       'Live',       'zr',    5),
  ('cards',    'qp',   'তাস',        'Cards',      'qp',    6),
  ('fishing',  'fish', 'মাছ ধরা',    'Fishing',    'fish',  7),
  ('recent',   'recent','সাম্প্রতিক','Recent',    'recent',8),
  ('favorite', 'fav',  'প্রিয়',      'Favorite',  'fav',   9)
on conflict (key) do nothing;

insert into public.games (id, name_bn, name_en, category, provider, hot, new, rtp, status, launched_at) values
  ('flyx','ফ্লাইএক্স','FlyX','best','Pragmatic',true,false,96.5,'active',now() - interval '2 days'),
  ('super-s','সুপার এস','Super S','best','PGSoft',true,false,97.1,'active',now() - interval '3 days'),
  ('super-s-2','সুপার এস দ্বিতীয়','Super S II','best','PGSoft',false,false,96.8,'active',now() - interval '4 days'),
  ('magic-s-wild-lock','ম্যাজিক এস ওয়াইল্ড লক','Magic S Wild Lock','best','PGSoft',false,true,96.2,'active',now() - interval '1 day'),
  ('wild-bounty-showdown','ওয়াইল্ড বাউন্টি শোডাউন','Wild Bounty Showdown','best','Pragmatic',true,false,96.0,'active',now() - interval '5 days'),
  ('super-s-deluxe','সুপার এস ডিলাক্স','Super S Deluxe','best','PGSoft',false,false,96.4,'active',now() - interval '6 days'),
  ('fortune-garuda-500','ফরচুন গরুড়া ৫০০','Fortune Garuda 500','best','Pragmatic',true,false,95.5,'active',now() - interval '7 days'),
  ('boxing-king','বক্সিং কিং','Boxing King','best','SpadeGaming',false,false,96.9,'active',now() - interval '8 days'),
  ('circus-joker-4096','সার্কাস জোকার ৪০৯৬','Circus Joker 4096','best','Playstar',false,true,97.0,'active',now() - interval '1 day'),
  ('super-elements','সুপার এলিমেন্টস','Super Elements','best','PGSoft',false,false,96.6,'active',now() - interval '2 days'),
  ('bounty-express','বাউন্টি এক্সপ্রেস','Bounty Express','slots','Pragmatic',true,false,96.1,'active',now() - interval '10 days'),
  ('pharaoh-power-x1000','ফারাওয়ের শক্তি x1000','Pharaoh''s Power x1000','slots','Pragmatic',true,false,95.8,'active',now() - interval '11 days'),
  ('super-fruit-slots','সুপার ফলের স্লট','Super Fruit Slots','slots','Playstar',false,false,96.3,'active',now() - interval '12 days'),
  ('alibaba-cave','Alibaba''s Cave of Fortune','Alibaba''s Cave of Fortune','slots','SpadeGaming',false,true,96.7,'active',now() - interval '2 days'),
  ('lucky-coin','লাকি কয়েন','Lucky Coin','slots','PGSoft',false,false,96.0,'active',now() - interval '13 days'),
  ('dragon-riches','ড্রাগন রিচেস','Dragon Riches','slots','Pragmatic',false,false,95.9,'active',now() - interval '14 days'),
  ('mini-crash','ক্রাশ','Crash','mini','InHouse',true,false,null,'active',now() - interval '3 days'),
  ('mini-dice','ডাইস','Dice','mini','InHouse',false,false,null,'active',now() - interval '4 days'),
  ('mini-plinko','প্লিংকো','Plinko','mini','InHouse',false,true,null,'active',now() - interval '1 day'),
  ('sports-football','ফুটবল','Football','sports','SABA',false,false,null,'active',now() - interval '5 days'),
  ('sports-cricket','ক্রিকেট','Cricket','sports','SABA',true,false,null,'active',now() - interval '2 days'),
  ('live-roulette','লাইভ রুলেট','Live Roulette','live','Evolution',false,false,null,'active',now() - interval '6 days'),
  ('live-baccarat','লাইভ ব্যাকারাত','Live Baccarat','live','Evolution',true,false,null,'active',now() - interval '6 days'),
  ('cards-andar-bahar','আন্দার বাহার','Andar Bahar','cards','InHouse',false,false,null,'active',now() - interval '7 days'),
  ('cards-teen-patti','টিন পাট্টি','Teen Patti','cards','InHouse',true,false,null,'active',now() - interval '3 days'),
  ('fishing-arcade','মাছ ধরা আর্কেড','Fishing Arcade','fishing','Pragmatic',false,false,null,'active',now() - interval '8 days'),
  ('fishing-war','মাছ ধরা যুদ্ধ','Fishing War','fishing','Pragmatic',false,true,null,'active',now() - interval '1 day')
on conflict (id) do nothing;

insert into public.jackpots (game, player, amount, currency) values
  ('Bounty Express','5***74win',95605.1,'BDT'),
  ('Pharaoh''s Power x1000','1***10win',148064.7,'BDT'),
  ('Fortune Garuda 500 Jackpot','1***34win',26826.4,'BDT'),
  ('Super Fruit Slots','6***66win',113125.5,'BDT'),
  ('Alibaba''s Cave of Fortune','2***82win',93158.8,'BDT'),
  ('Bounty Express','2***98win',34013.8,'BDT');
