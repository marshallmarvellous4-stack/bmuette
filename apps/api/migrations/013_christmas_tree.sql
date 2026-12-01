-- Christmas Tree: a full-screen (tier 4) seasonal gift between Supernova (500) and Orbit (1000).
update gifts set sort = 10 where slug = 'orbit';
insert into gifts (slug, name, coins, tier, sort) values ('xmas', 'Christmas Tree', 750, 4, 9)
  on conflict (slug) do nothing;
