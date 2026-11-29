-- A premium Gift Box, priced between Trophy (200) and Supernova (500).
update gifts set sort = 9 where slug = 'orbit';
update gifts set sort = 8 where slug = 'supernova';
insert into gifts (slug, name, coins, tier, sort) values ('giftbox', 'Gift Box', 300, 3, 7)
  on conflict (slug) do nothing;
