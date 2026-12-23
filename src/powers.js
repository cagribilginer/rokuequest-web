// What the hero can carry from hall to hall. Two powers that fit together also give a third one.
import { told } from './text.js';

export const POWERS = told({
  trail: { name: 'Ateş izi', text: 'Atıldığın yolda düşmanı yakan alev kalır.' },
  twin: { name: 'Çift atılma', text: 'Beklemeden iki kez atılırsın.' },
  mirror: { name: 'Ayna', text: 'Altı saniyede bir, sana gelen ok ya da büyü sahibine döner.' },
  shock: { name: 'Gümbürtü', text: 'Bir şey açınca yakındaki düşmanlar savrulur.' },
  lamp: { name: 'Büyük fener', text: 'Uzağı görürsün, meşaleler geç söner.' },
  hands: { name: 'Hızlı eller', text: 'İki kat hızlı ararsın.' },
  echo: { name: 'Yankı', text: 'Bir kıvılcım rünün yönünü gösterir.' },
  heart: { name: 'Sağlam yürek', text: 'Bir can fazlan olur, canların dolar.' },
});
export const FUSIONS = told({
  storm: { of: ['trail', 'twin'], name: 'Alev fırtınası', text: 'Her atılmanın sonunda çevren alev alır.' },
  blast: { of: ['trail', 'shock'], name: 'Barut', text: 'Açtığın her şey yakındaki düşmanların yüzüne patlar.' },
  edge: { of: ['mirror', 'twin'], name: 'Keskin ayna', text: 'Atılırken değdiğin her ok ve büyü sahibine döner.' },
  flash: { of: ['lamp', 'shock'], name: 'Çakan fener', text: 'Fenerin beş saniyede bir çakar, yakındakiler sersemler.' },
  sense: { of: ['hands', 'echo'], name: 'Altıncı his', text: 'Isıran sandığı görürsün, boş çıkan ışığını azaltmaz.' },
  phoenix: { of: ['heart', 'trail'], name: 'Anka', text: 'Canın bitince bir kez alevlerin içinden dönersin.' },
});
export const MOST_HEARTS = 6;
export const fusionsOf = owned => Object.keys(FUSIONS).filter(f => FUSIONS[f].of.every(p => owned.includes(p)));
/** The fusions a power would complete now */
export const completes = (power, owned) => owned.includes(power) ? [] : fusionsOf([...owned, power]).filter(f => !fusionsOf(owned).includes(f));

/** Up to three different powers. If one of them can complete a fusion, one such power is always among them. */
export function offer(random, owned, max) {
  const left = Object.keys(POWERS).filter(p => p === 'heart' ? max < MOST_HEARTS : !owned.includes(p)), out = [];
  const take = list => { const p = random.pick(list); out.push(p); left.splice(left.indexOf(p), 1); };
  const fitting = left.filter(p => completes(p, owned).length); if (fitting.length) take(fitting);
  while (out.length < 3 && left.length) take(left);
  return out.sort(() => random.next() - .5);
}
