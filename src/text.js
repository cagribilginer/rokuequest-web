// The game is written in Turkish. This file holds the same words in English.
// The language comes from ?lang=en in the address, or else from <html lang> in index.html.
const s = n => n === 1 ? '' : 's';

/** Turkish text: English text, or a function where the number changes the words */
export const EN = {
  // The frame around the hall
  'Oyun alanı': 'Game view', 'Kalan ışık': 'Light left', 'Büyücü': 'Wizard', 'Ses açık': 'Sound on', 'Ses kapalı': 'Sound off', 'Dur': 'Pause', 'Ara': 'Search', 'Atıl': 'Dash',
  '{0} can': n => `${n} heart${s(n)}`, 'Büyücü, {0} can': n => `Wizard, ${n} heart${s(n)}`,

  // Screens
  'Rün bu salonda bir yerde saklı. Fenerin yaklaştıkça ısınır.': 'A rune is hidden in this hall. Your lantern warms as you get close.',
  'Silahın yok: atıl, kaç, düşmanları birbirine vurdur.': 'You have no weapon: dash, dodge, make your enemies hit each other.',
  'En altta büyücü bekliyor.': 'The wizard waits at the bottom.',
  'Oyuna başla': 'Start', "Yürü: WASD ya da oklar. Ara: E'yi basılı tut. Atıl: Boşluk. Dur: Esc": 'Move: WASD or arrows. Search: hold E. Dash: Space. Pause: Esc',
  'Tam ekran': 'Full screen', 'Tam ekran için Paylaş, sonra Ana Ekrana Ekle': 'For full screen: Share, then Add to Home Screen', 'Kapat': 'Close',
  'Durdu': 'Paused', 'Devam et': 'Resume', 'Baştan başla': 'Start over', 'Yeniden dene': 'Try again', 'Büyücüyü yeniden dene': 'Face the wizard again',
  'Bir güç seç': 'Choose a power', 'Kalabalığı atlattın, iki güç senin.': 'You survived the crowd. Two powers are yours.',
  '{0} salon geçtin. Bir canın geri geldi.': n => `${n} hall${s(n)} cleared. One heart came back.`, '{0} tuşlarıyla da seçebilirsin': 'Keys {0} work too',
  'Yolunu seç': 'Choose your way', 'Daha derine': 'Deeper down', 'Son kapı': 'The last door', 'Bütün canların geri geldi. Büyücü seni bekliyor.': 'All your hearts are back. The wizard is waiting.', 'Büyücünün kapısı': "The wizard's door",
  'Fenerin söndü': 'Your light went out', 'İlk salonda kaldın': 'You never left the first hall', '{0} salon geçtin': n => `You cleared ${n} hall${s(n)}`, ', {0} düşman düşürdün': n => ` and took down ${n} ${n === 1 ? 'enemy' : 'enemies'}`,
  'Büyücü düştü': 'The wizard has fallen', 'Rün artık senin. Zindana gün ışığı doluyor.': 'The rune is yours. Daylight fills the dungeon.', 'Süre {0}, {1} salon, {2} düşman.': (time, halls, kills) => `Time ${time}, ${halls} hall${s(halls)}, ${kills} ${kills === 1 ? 'enemy' : 'enemies'}.`, 'Daha derine in': 'Go deeper',
  'Oyun açılamadı': 'The game could not start', 'Çizimler yüklenmedi. Sayfayı yenile.': 'The pictures did not load. Reload the page.', 'Yenile': 'Reload',

  // What ended the run. A full stop follows.
  'Karanlık seni yuttu': 'The dark swallowed you', 'Şövalyenin kılıcına yakalandın': "A knight's sword caught you", 'Bir ok seni buldu': 'An arrow found you', 'Zebani seni yakaladı': 'An imp got hold of you', 'Isıran sandığa yem oldun': 'A biting chest had you for dinner',
  'Bombadan kaçamadın': 'You did not outrun the bomb', 'Dev seni ezdi': 'An ogre flattened you', 'Şamanın büyüsü sana yetişti': "A shaman's spell caught up with you", 'Boşluğa düştün': 'You fell into the void', 'Yerden fışkıran alev seni yaktı': 'Fire from the floor burned you',
  'Büyücünün kıvılcımları seni buldu': "The wizard's sparks found you", 'Büyücünün yıldızından kaçamadın': "The wizard's star hit you", 'Büyücünün alevi seni yaktı': "The wizard's flames burned you",

  // News at the edge of the hall
  'Güçlerin birleşti: {0}': 'Your powers fused: {0}',
  'Yeni düşman: Bombacı': 'New enemy: Bomber', 'Bombasına doğru atıl, geri tekmele.': 'Dash into his bomb to kick it back.', 'Yeni düşman: Dev': 'New enemy: Ogre', 'Çizgisinden kaç. Duvara çarparsa sersemler.': 'Get off his line. If he hits a wall, he is stunned.', 'Yeni düşman: Şaman': 'New enemy: Shaman', 'Büyüsü seni izler. Başka bir düşmanın arkasına dolan.': 'His spell follows you. Slip behind another enemy.',
  'Rünü bul': 'Find the rune', 'Kalkanını yalnız o kırar. Fenerini izle.': 'Only it breaks his shield. Watch your lantern.', 'Rünü yine sakladı': 'He hid the rune again', 'Suda alev yanmaz ama yavaşsın.': 'Water puts out the flames, but it slows you.', 'Zemin çöküyor': 'The floor is falling', 'Ortada kal, rünü son kez bul.': 'Stay near the middle. Find the rune one last time.',
  'Kalkan kırıldı': 'The shield is broken', 'Yıldızı gelince ona doğru atıl, geri yolla.': 'When his star comes, dash towards him to send it back.', 'Üçe bölündü': 'He split in three', 'Gerçeğinin gölgesi var, fenerin ona ısınır. Ona doğru atıl.': 'The real one casts a shadow and warms your lantern. Dash towards him.', 'Son darbe': 'The final blow', 'Yıldızı sana geri yollar. Her gelişinde yeniden atıl.': 'He sends the star back. Dash again every time it comes.',
  'Kapı açıldı': 'The door is open', 'Işığa doğru yürü.': 'Walk into the light.',

  // Halls
  'Toprak salonu': 'Hall of Earth', 'Yosunlu, dar ve sakin.': 'Mossy, narrow and calm.',
  'Hava salonu': 'Hall of Air', 'Rüzgâr boşluklara iter. Düşmanları da.': 'The wind pushes you into the gaps. Your enemies too.', 'Boşlukların üstünden atıl. Dev düşerse ölür.': 'Dash over the gaps. An ogre that falls is gone.',
  'Su salonu': 'Hall of Water', 'Su yükselir, yavaşlatır, bombayı söndürür.': 'The water rises, slows you down and puts out bombs.', 'Suda yavaşsın ama atılman aynı.': 'Water slows your steps, not your dash.',
  'Ateş salonu': 'Hall of Fire', 'Zeminden alev fışkırır, kimseyi seçmez.': 'Flames shoot from the floor and spare no one.', 'Izgaralar parlayınca çekil, düşmanı üstüne çek.': 'Step off the grates when they glow. Lure enemies onto them.',
  'Büyücünün salonu': "The Wizard's Hall", 'Rünü bul, kalkanını kır, büyüsünü ona geri yolla.': 'Find the rune, break his shield, send his magic back.',
  'Kalabalık': 'Crowded', 'Daha çok düşman, iki güç kartı.': 'More enemies, two power cards.', 'Şifalı çeşme': 'Healing fountain', 'Az düşman, iki can. Güç kartı yok.': 'Few enemies, two hearts. No power card.',

  // Powers
  'Ateş izi': 'Fire trail', 'Atıldığın yolda düşmanı yakan alev kalır.': 'Your dash leaves flames that burn enemies.', 'Çift atılma': 'Double dash', 'Beklemeden iki kez atılırsın.': 'Dash twice without a pause.', 'Ayna': 'Mirror', 'Altı saniyede bir, sana gelen ok ya da büyü sahibine döner.': 'Every six seconds, an arrow or spell flies back to its owner.',
  'Gümbürtü': 'Thunderclap', 'Bir şey açınca yakındaki düşmanlar savrulur.': 'Opening something throws nearby enemies back.', 'Büyük fener': 'Big lantern', 'Uzağı görürsün, meşaleler geç söner.': 'See further. The torches last longer.', 'Hızlı eller': 'Quick hands', 'İki kat hızlı ararsın.': 'Search twice as fast.',
  'Yankı': 'Echo', 'Bir kıvılcım rünün yönünü gösterir.': 'A spark points towards the rune.', 'Sağlam yürek': 'Stout heart', 'Bir can fazlan olur, canların dolar.': 'One more heart, and all of them refilled.',
  'Alev fırtınası': 'Firestorm', 'Her atılmanın sonunda çevren alev alır.': 'Every dash ends in a ring of fire.', 'Barut': 'Gunpowder', 'Açtığın her şey yakındaki düşmanların yüzüne patlar.': 'Everything you open blows up in the faces of nearby enemies.', 'Keskin ayna': 'Sharp mirror', 'Atılırken değdiğin her ok ve büyü sahibine döner.': 'Every arrow and spell you dash through flies back to its owner.',
  'Çakan fener': 'Flash lantern', 'Fenerin beş saniyede bir çakar, yakındakiler sersemler.': 'Your lantern flashes every five seconds and stuns whoever is near.', 'Altıncı his': 'Sixth sense', 'Isıran sandığı görürsün, boş çıkan ışığını azaltmaz.': 'You can tell which chests bite. Empty ones cost no light.', 'Anka': 'Phoenix', 'Canın bitince bir kez alevlerin içinden dönersin.': 'When your hearts run out, you rise from the flames once.',

  // Words over the figures
  'Boş, ışık azaldı': 'Empty, light lost', 'Boş': 'Empty', '+1 can': '+1 heart', '+2 can': '+2 hearts', 'Sandık ısırdı!': 'The chest bit you!', 'Kapı açılıyor, dayan!': 'The door is opening, hold on!', 'Düştü!': 'Fell!', 'Söndü': 'Fizzled out', 'Su yükseliyor': 'The water is rising', 'Geri al!': 'Right back at you!', 'Küllerinden doğdun': 'Risen from the ashes', 'Meşaleler söndü': 'The torches went out',
  'Yan!': 'Burn!', 'Boğul!': 'Drown!', 'Düş!': 'Fall!', 'Yeter artık!': 'Enough!', 'Bu nasıl olur?': 'How can this be?', 'Fenerin... çok parlak': 'Your lantern... so bright', 'O kadar kolay değil': 'Not that easily', 'Kalkan tuttu': 'The shield held', 'Gölgeydi': 'Only a shadow', 'Kalkanım!': 'My shield!',
};

const page = globalThis.document?.documentElement, asked = globalThis.location && new URLSearchParams(location.search).get('lang');
export const lang = (asked || page?.lang || 'tr') === 'en' ? 'en' : 'tr';

/** Says it in the language of the page. {0}, {1} are filled with what follows the text. */
export function tr(text, ...fill) {
  const said = lang === 'en' ? EN[text] ?? text : text;
  return typeof said === 'function' ? said(...fill) : String(said).replace(/\{(\d)\}/g, (_, i) => fill[i]);
}
/** The same for a whole table of names and texts */
export const told = v => typeof v === 'string' ? tr(v) : Array.isArray(v) ? v.map(told) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, w]) => [k, told(w)])) : v;
/** And for the words that already stand on the page */
export function tellPage() {
  if (lang !== 'en') return; page.lang = 'en'; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { const n = walk.currentNode, word = n.data.trim(); if (EN[word]) n.data = tr(word); }
  for (const e of document.querySelectorAll('[title],[aria-label]')) for (const a of ['title', 'aria-label']) if (e.hasAttribute(a)) e.setAttribute(a, tr(e.getAttribute(a)));
}
