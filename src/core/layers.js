// Ebenen-Register: eine Stelle, die weiß, welche Ebenen es gibt, ob sie an sind und zu welchen Themen sie gehören.
// Die Oberfläche (Chips, Seitenleiste, Themen-Leiste) liest nur von hier und schreibt nur hierher → alles bleibt synchron.
//
// Ebene: { id, label, group: 'main' | 'more', topics: ['transit', …], section?, on, apply(on) }
//   group   main = Schnellauswahl im Hauptpanel, more = Seitenleiste „Weitere Ebenen“
//   topics  Themen, zu denen die Ebene gehört (ein Klick auf das Thema schaltet alle seine Ebenen gemeinsam)
//   section Überschrift in „Weitere Ebenen“ (Standard: erstes Thema, sonst 'effects')
// Themen-Kennungen: siehe TOPICS; Beschriftung in den Wörterbüchern unter topic.<id>.
export const TOPICS = ['transit', 'infra', 'safety', 'around', 'nature', 'leisure', 'weather'];

export function createLayerRegistry() {
  const layers = new Map();
  const listeners = new Set();
  const notify = () => listeners.forEach((fn) => fn());

  const api = {
    /** Ebene anmelden und Anfangszustand anwenden. */
    register({ id, label, group = 'more', topics = [], section, on = true, apply }) {
      if (layers.has(id)) throw new Error(`Ebene "${id}" ist schon angemeldet`);
      for (const tp of topics) if (!TOPICS.includes(tp)) throw new Error(`Ebene "${id}": unbekanntes Thema "${tp}"`);
      const layer = { id, label, group: group === 'main' ? 'main' : 'more', topics, section: section || topics[0] || 'effects', on: !!on, apply: apply || (() => {}) };
      layers.set(id, layer);
      layer.apply(layer.on);
      notify();
      return layer;
    },
    all: () => [...layers.values()],
    get: (id) => layers.get(id),
    set(id, on) {
      const l = layers.get(id); if (!l || l.on === !!on) return;
      l.on = !!on; l.apply(l.on); notify();
    },
    toggle(id) { const l = layers.get(id); if (l) api.set(id, !l.on); },
    /** Ebenen eines Themas */
    ofTopic: (tp) => [...layers.values()].filter((l) => l.topics.includes(tp)),
    /** 'on' (alle an) | 'off' (alle aus) | 'mixed' | 'none' (keine Ebene vorhanden) */
    topicState(tp) {
      const ls = api.ofTopic(tp);
      if (!ls.length) return 'none';
      const n = ls.filter((l) => l.on).length;
      return n === ls.length ? 'on' : n === 0 ? 'off' : 'mixed';
    },
    /** Alles an, außer es ist schon alles an → dann alles aus. */
    toggleTopic(tp) {
      const on = api.topicState(tp) !== 'on';
      for (const l of api.ofTopic(tp)) { if (l.on !== on) { l.on = on; l.apply(on); } }
      notify();
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
  return api;
}
