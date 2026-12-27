-- Run once in Supabase SQL Editor (new project).
begin;
create table if not exists public.ruach_admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.ruach_admins enable row level security;
revoke all on public.ruach_admins from anon, authenticated;
grant select on public.ruach_admins to authenticated;
create policy "ruach admin reads self" on public.ruach_admins for select to authenticated using (user_id = auth.uid());
create table if not exists public.ruach_projects (
 id text primary key, category text not null check(category in ('web','graphics','email','video')),
 group_name text not null default '', title text not null, description text not null default '',
 media_url text not null, preview_url text not null default '', poster_url text not null default '',
 alt_text text not null default '', live_url text not null default '', sort_order integer not null default 0,
 published boolean not null default true
);
alter table public.ruach_projects enable row level security;
grant select on public.ruach_projects to anon, authenticated;
grant insert,update,delete on public.ruach_projects to authenticated;
create policy "ruach public read" on public.ruach_projects for select to anon, authenticated using (published);
create policy "ruach owner manages" on public.ruach_projects for all to authenticated
 using (exists(select 1 from public.ruach_admins where user_id=auth.uid()))
 with check (exists(select 1 from public.ruach_admins where user_id=auth.uid()));
insert into storage.buckets (id,name,public) values ('ruacheon-media','ruacheon-media',true) on conflict(id) do nothing;
create policy "ruach media admin upload" on storage.objects for insert to authenticated
 with check (bucket_id='ruacheon-media' and exists(select 1 from public.ruach_admins where user_id=auth.uid()));
insert into public.ruach_projects (id,category,group_name,title,description,media_url,preview_url,poster_url,alt_text,live_url,sort_order,published) values
('web-1','web','','SaaS Analytics Dashboard','Modern data visualization & clean UX','Web/Web 1.png','Web/Web 1.png','','SaaS Dashboard','https://example.com/saas-dashboard',1,true),
('web-2','web','','Fashion E-commerce Platform','High-conversion product pages','Web/Web 2.png','Web/Web 2.png','','Fashion E-commerce','https://example.com/ecommerce',2,true),
('web-3','web','','Fintech Mobile Banking','Secure & intuitive interface','Web/Web 3.png','Web/Web 3.png','','Fintech App','https://example.com/fintech',3,true),
('web-4','web','','Luxury Real Estate Portal','Immersive property showcase','Web/Web 4.png','Web/Web 4.png','','Real Estate Portal','https://example.com/real-estate',4,true),
('web-5','web','','Telemedicine Platform','Patient-first design & booking flow','Web/Web 5.png','Web/Web 5.png','','HealthTech Platform','https://example.com/healthtech',5,true),
('web-6','web','','Crypto Trading Exchange','Dark mode trading terminal','Web/Web 6.png','Web/Web 6.png','','Crypto Exchange','https://example.com/crypto',6,true),
('web-7','web','','Online Learning Academy','Interactive course experience','Web/Web 7.png','Web/Web 7.png','','Education Platform','https://example.com/edtech',7,true),
('web-8','web','','Fitness Coaching App','Motivational & conversion-focused','Web/Web 8.png','Web/Web 8.png','','Fitness App Landing','https://example.com/fitness',8,true),
('web-9','web','','Creative Agency Showcase','Bold visuals & case studies','Web/Web 9.png','Web/Web 9.png','','Digital Agency Site','https://example.com/agency',9,true),
('web-10','web','','Premium Restaurant Site','Menu & reservation experience','Web/Web 10.png','Web/Web 10.png','','Restaurant Website','https://example.com/restaurant',10,true),
('web-11','web','','SaaS Marketing Landing','High-conversion hero section','Web/Web 11.png','Web/Web 11.png','','SaaS Marketing Page','https://example.com/saas-marketing',11,true),
('web-12','web','','Travel Experience Platform','Inspirational destination explorer','Web/Web 12.png','Web/Web 12.png','','Travel Booking Site','https://example.com/travel',12,true),
('web-13','web','','Personal Brand Portfolio','Minimal & elegant showcase','Web/Web 13.png','Web/Web 13.png','','Creative Portfolio','https://example.com/portfolio-template',13,true),
('graphics-1','graphics','','Sleek Minimal Mark','Refined simplicity with quiet confidence','images/Graphics 2.jpg','images/Graphics 2.jpg','','Sleek Minimal Mark','',1,true),
('graphics-2','graphics','','Warm Retro Vibe','Nostalgic tones and inviting texture','images/Graphics 3.jpg','images/Graphics 3.jpg','','Warm Retro Vibe','',2,true),
('graphics-3','graphics','','Sharp Geometric Edge','Precision lines and modern tension','images/Graphics 4.jpg','images/Graphics 4.jpg','','Sharp Geometric Edge','',3,true),
('graphics-4','graphics','','Elegant Serif Flow','Graceful curves with timeless poise','images/Graphics 5.jpg','images/Graphics 5.jpg','','Elegant Serif Flow','',4,true),
('graphics-5','graphics','','Raw Urban Grit','Bold attitude and street-level energy','images/Graphics 6.jpg','images/Graphics 6.jpg','','Raw Urban Grit','',5,true),
('graphics-6','graphics','','Electric Night Pulse','Vibrant glow and nocturnal rhythm','images/Graphics 7.jpg','images/Graphics 7.jpg','','Electric Night Pulse','',6,true),
('graphics-7','graphics','','Organic Handcrafted Touch','Warm imperfection and soulful detail','images/Graphics 8.jpg','images/Graphics 8.jpg','','Organic Handcrafted Touch','',7,true),
('graphics-8','graphics','','Fluid Abstract Motion','Dynamic flow and emotional depth','images/Graphics 9.jpg','images/Graphics 9.jpg','','Fluid Abstract Motion','',8,true),
('graphics-9','graphics','','Crisp Professional Line','Clean authority with quiet strength','images/Graphics 10.png','images/Graphics 10.png','','Crisp Professional Line','',9,true),
('graphics-10','graphics','','Fierce Competitive Spirit','Intense energy and bold presence','images/Graphics 11.jpg','images/Graphics 11.jpg','','Fierce Competitive Spirit','',10,true),
('graphics-11','graphics','','Gentle Natural Harmony','Calm balance and earthy warmth','images/Graphics 12.jpg','images/Graphics 12.jpg','','Gentle Natural Harmony','',11,true),
('graphics-12','graphics','','Retro Wave Nostalgia','Vintage glow with future echoes','images/Graphics 13.jpg','images/Graphics 13.jpg','','Retro Wave Nostalgia','',12,true),
('graphics-13','graphics','','Refined Ornamental Grace','Delicate detail with regal poise','images/Graphics 14.jpg','images/Graphics 14.jpg','','Refined Ornamental Grace','',13,true),
('graphics-14','graphics','','Playful Character Energy','Fun personality with welcoming charm','images/Graphics 15.jpg','images/Graphics 15.jpg','','Playful Character Energy','',14,true),
('graphics-15','graphics','','Clever Hidden Depth','Smart layers and subtle surprise','images/Graphics 16.jpg','images/Graphics 16.jpg','','Clever Hidden Depth','',15,true),
('graphics-16','graphics','','Distorted Digital Edge','Glitch tension and futuristic bite','images/Graphics 17.jpg','images/Graphics 17.jpg','','Distorted Digital Edge','',16,true),
('graphics-17','graphics','','Rhythmic Sound Visual','Pulsing motion and audio emotion','images/Graphics 18.jpg','images/Graphics 18.jpg','','Rhythmic Sound Visual','',17,true),
('graphics-18','graphics','','Powerful Drive Symbol','Intense motivation and forward force','images/Graphics 19.jpg','images/Graphics 19.jpg','','Powerful Drive Symbol','',18,true),
('graphics-19','graphics','','Rustic Crafted Seal','Handmade warmth and authentic texture','images/Graphics 20.jpg','images/Graphics 20.jpg','','Rustic Crafted Seal','',19,true),
('graphics-20','graphics','','Wanderlust Horizon','Endless journey and open adventure','images/Graphics 21.jpg','images/Graphics 21.jpg','','Wanderlust Horizon','',20,true),
('graphics-21','graphics','','Vibrant Festival Burst','Explosive color and collective joy','images/Graphics 22.jpg','images/Graphics 22.jpg','','Vibrant Festival Burst','',21,true),
('graphics-22','graphics','','Intelligent Connection Node','Smart networks and bright insight','images/Graphics 23.jpg','images/Graphics 23.jpg','','Intelligent Connection Node','',22,true),
('graphics-23','graphics','','Joyful Companion Mark','Warm loyalty and playful spirit','images/Graphics 24.jpg','images/Graphics 24.jpg','','Joyful Companion Mark','',23,true),
('graphics-24','graphics','','Timeless Precision Crest','Masterful detail and enduring class','images/Graphics 25.jpg','images/Graphics 25.jpg','','Timeless Precision Crest','',24,true),
('graphics-25','graphics','','Rebel Street Pulse','Defiant rhythm and authentic edge','images/Graphics 26.jpg','images/Graphics 26.jpg','','Rebel Street Pulse','',25,true),
('graphics-26','graphics','','Serene Herbal Balance','Calm restoration and gentle strength','images/Graphics 27.jpg','images/Graphics 27.jpg','','Serene Herbal Balance','',26,true),
('graphics-27','graphics','','Neon Battle Shield','Glowing intensity and fierce defense','images/Graphics 28.jpg','images/Graphics 28.jpg','','Neon Battle Shield','',27,true),
('graphics-28','graphics','','Roasted Craft Warmth','Rich aroma and inviting depth','images/Graphics 29.jpg','images/Graphics 29.jpg','','Roasted Craft Warmth','',28,true),
('graphics-29','graphics','','Sonic Wave Motion','Rhythmic flow and vibrant frequency','images/Graphics 30.jpg','images/Graphics 30.jpg','','Sonic Wave Motion','',29,true),
('graphics-30','graphics','','cool design','Vibrant frequency','images/Graphics 32.jpg','images/Graphics 32.jpg','','Sonic Wave Motion','',30,true),
('graphics-31','graphics','','Adorable design','Rhythmic and vibrant','images/Graphics 33.jpg','images/Graphics 33.jpg','','Sonic Wave Motion','',31,true),
('email-1','email','','Warm Welcome Flow','Inviting first impression','Email Marketing/Bro2.jpg','Email Marketing/Bro2.jpg','','Email Design 1','',1,true),
('email-2','email','','Fresh Weekly Pulse','Consistent connection','Email Marketing/Bro3.jpg','Email Marketing/Bro3.jpg','','Email Design 2','',2,true),
('email-3','email','','Gentle Reminder Glow','Soft re-engagement','Email Marketing/Bro 4.jpg','Email Marketing/Bro 4.jpg','','Email Design 3','',3,true),
('email-4','email','','Bright Offer Spark','Exciting opportunity','Email Marketing/Bro 5.jpg','Email Marketing/Bro 5.jpg','','Email Design 4','',4,true),
('email-5','email','','Calm Trust Builder','Steady relationship','Email Marketing/Bro 6.jpg','Email Marketing/Bro 6.jpg','','Email Design 5','',5,true),
('email-6','email','','Bold Value Highlight','Clear benefit focus','Email Marketing/Bro 7.jpg','Email Marketing/Bro 7.jpg','','Email Design 6','',6,true),
('email-7','email','','Smooth Journey Step','Guided progression','Email Marketing/Bro 8.jpg','Email Marketing/Bro 8.jpg','','Email Design 7','',7,true),
('email-8','email','','Cozy Update Vibe','Friendly refresh','Email Marketing/Bro 9.jpg','Email Marketing/Bro 9.jpg','','Email Design 8','',8,true),
('email-9','email','','Quiet Confidence Note','Subtle authority','Email Marketing/Bro 11.jpg','Email Marketing/Bro 11.jpg','','Email Design 10','',9,true),
('email-10','email','','Energetic Call Spark','Motivational push','Email Marketing/Bro 12.jpg','Email Marketing/Bro 12.jpg','','Email Design 11','',10,true),
('email-11','email','','Gentle Nudge Touch','Soft encouragement','Email Marketing/Bro 13.jpg','Email Marketing/Bro 13.jpg','','Email Design 12','',11,true),
('email-12','email','','Bright Discovery Wave','Exciting reveal','Email Marketing/Bro 14.jpg','Email Marketing/Bro 14.jpg','','Email Design 13','',12,true),
('email-13','email','','Steady Loyalty Link','Lasting connection','Email Marketing/Bro 15.jpg','Email Marketing/Bro 15.jpg','','Email Design 14','',13,true),
('email-14','email','','Vibrant Reward Glow','Grateful appreciation','Email Marketing/Bro 16.jpg','Email Marketing/Bro 16.jpg','','Email Design 15','',14,true),
('email-15','email','','Calm Reflection Note','Thoughtful pause','Email Marketing/Bro 17.jpg','Email Marketing/Bro 17.jpg','','Email Design 16','',15,true),
('email-16','email','','Dynamic Next Step','Forward momentum','Email Marketing/Bro 18.jpg','Email Marketing/Bro 18.jpg','','Email Design 17','',16,true),
('email-17','email','','Crisp Choice Moment','Clear decision prompt','Email Marketing/Menu.jpg','Email Marketing/Menu.jpg','','Email Design 18','',17,true),
('email-18','email','','Dreamy Escape Call','Inspiring wanderlust','Email Marketing/travel.jpg','Email Marketing/travel.jpg','','Email Design 19','',18,true),
('email-19','email','','Serene Journey Hint','Peaceful invitation','Email Marketing/Travel 2.jpg','Email Marketing/Travel 2.jpg','','Email Design 20','',19,true),
('email-20','email','','Vivid Horizon Pull','Adventure spark','Email Marketing/Travel 3.jpg','Email Marketing/Travel 3.jpg','','Email Design 21','',20,true),
('email-21','email','','Open Road Whisper','Quiet exploration vibe','Email Marketing/Travel 4.png','Email Marketing/Travel 4.png','','Email Design 22','',21,true),
('email-22','email','','Open Road Whisper','Quiet exploration vibe','Email Marketing/Email 1.jpg','Email Marketing/Email 1.jpg','','Email Design 23','',22,true),
('email-23','email','','Open Road Whisper','Quiet exploration vibe','Email Marketing/Email 2.jpg','Email Marketing/Email 2.jpg','','Email Design 25','',23,true),
('email-24','email','','Open Road Whisper','Quiet exploration vibe','Email Marketing/Email 3.jpg','Email Marketing/Email 3.jpg','','Email Design 26','',24,true),
('email-25','email','','Open Road Whisper','Quiet exploration vibe','Email Marketing/Email 4.jpg','Email Marketing/Email 4.jpg','','Email Design 27','',25,true),
('email-26','email','','Open Road Whisper','Quiet exploration vibe','Email Marketing/Email 5.jpg','Email Marketing/Email 5.jpg','','Email Design 28','',26,true),
('email-27','email','','Open Road Whisper','Quiet exploration vibe','Email Marketing/Email 6.jpg','Email Marketing/Email 6.jpg','','Email Design 29','',27,true),
('email-28','email','','Open Road Whisper','Quiet exploration vibe','Email Marketing/Email 7.jpg','Email Marketing/Email 7.jpg','','Email Design 30','',28,true),
('video-1','video','','Portrait','Elegant character showcase','Videos/PORTRAIT.mp4','Videos/PORTRAIT.mp4','thumbnails/PORTRAIT.jpg','','',1,true),
('video-2','video','','Havana','Vibrant city energy edit','Videos/Havana.mp4','Videos/Havana.mp4','thumbnails/Havana.jpg','','',2,true),
('video-3','video','','Kharis Collection','Fashion & lifestyle reel','Videos/Kharis Collection.mp4','Videos/Kharis Collection.mp4','thumbnails/Kharis Collection.jpg','','',3,true),
('video-4','video','','RCCG KLC Logo','Smooth logo reveal animation','Videos/RCCG KLC LOGO-1.mp4','Videos/RCCG KLC LOGO-1.mp4','thumbnails/RCCG KLC LOGO-1.jpg','','',4,true),
('video-5','video','','Mathematical Keyz Logo Intro','Dynamic logo animation','Videos/MATHEMATICALKEYZ LOGO INTRO.mp4','Videos/MATHEMATICALKEYZ LOGO INTRO.mp4','thumbnails/MATHEMATICALKEYZ LOGO INTRO.jpg','','',5,true),
('video-6','video','','Zim Gas 17','Creative brand edit','Videos/ZIM GAS 17.mp4','Videos/ZIM GAS 17.mp4','thumbnails/ZIM GAS 17.jpg','','',6,true),
('video-7','video','','Zim Gas 18','Brand storytelling','Videos/ZIM GAS 18.mp4','Videos/ZIM GAS 18.mp4','thumbnails/ZIM GAS 18.jpg','','',7,true),
('video-8','video','','Zim Gas Easter','Festive campaign edit','Videos/ZIM GAS EASTER.mp4','Videos/ZIM GAS EASTER.mp4','thumbnails/ZIM GAS EASTER.jpg','','',8,true),
('video-9','video','','Zim Gas El-Adha','Meaningful celebration edit','Videos/ZIM GAS EL-ADHA.mp4','Videos/ZIM GAS EL-ADHA.mp4','thumbnails/ZIM GAS EL-ADHA.jpg','','',9,true),
('video-10','video','','Merry Christmas Timest 2','Holiday greeting video','Videos/MERRY CHRISTMAS TIMEST 2.mp4','Videos/MERRY CHRISTMAS TIMEST 2.mp4','thumbnails/MERRY CHRISTMAS TIMEST 2.jpg','','',10,true),
('video-11','video','','Impact Spring Christmas','Inspirational seasonal edit','Videos/IMPACT SPRING CHRISTMAS.mp4','Videos/IMPACT SPRING CHRISTMAS.mp4','thumbnails/IMPACT SPRING CHRISTMAS.jpg','','',11,true),
('video-12','video','','Project 12','Coming soon','Videos/Wisdom Flash.mp4','Videos/Wisdom Flash.mp4','thumbnails/      ','','',12,true) on conflict(id) do nothing;
commit;
