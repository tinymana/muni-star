-- Every course's board belongs to the people who play there. Only records nobody has taken change hands. Run after records.sql and seasons.sql.
with own (course, kind, name) as (values
  ('coyote', 'low', 'Lupe Ortega'), ('coyote', 'drive', 'Rattler Quinn'), ('coyote', 'putt', 'Dusty Alvarado'), ('coyote', 'pin3', 'Sheriff Boyd'), ('coyote', 'pin6', 'Cactus Jean'),
  ('harbor', 'low', 'Old Nell Tierney'), ('harbor', 'drive', 'Gull McCready'), ('harbor', 'putt', 'Skip Halloran'), ('harbor', 'pin4', 'Father Doyle'), ('harbor', 'pin7', 'Coach Renfro'),
  ('quarry', 'low', 'Gravel Gwen Sato'), ('quarry', 'drive', 'Boomer Voss'), ('quarry', 'putt', 'Dynamite Dee'), ('quarry', 'pin2', 'Foreman Ruiz'), ('quarry', 'pin6', 'Walt the Starter'),
  ('lagoon', 'low', 'Professor Finch'), ('lagoon', 'drive', 'Gator Boudreaux'), ('lagoon', 'putt', 'Maxie Fontaine'), ('lagoon', 'pin2', 'Swamp Annie'), ('lagoon', 'pin5', 'Professor Finch'),
  ('moon', 'low', 'Major Kessler'), ('moon', 'drive', 'Zip Okafor'), ('moon', 'putt', 'Captain Reyes'), ('moon', 'pin2', 'Dr. Luna Park'), ('moon', 'pin5', 'Major Kessler')
), a as (update muni.marks m set name = own.name from own where m.course = own.course and m.kind = own.kind and m.player is null returning 1),
b as (update muni.season_seed m set name = own.name from own where m.course = own.course and m.kind = own.kind returning 1),
c as (update muni.season_marks m set name = own.name from own where m.course = own.course and m.kind = own.kind and m.player is null returning 1)
select (select count(*) from a) as records, (select count(*) from b) as openers, (select count(*) from c) as season;
