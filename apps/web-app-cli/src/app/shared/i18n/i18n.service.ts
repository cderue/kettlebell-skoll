import { Injectable, computed, signal } from '@angular/core';
import { Lang } from '../domain/lang';
import { TRANSLATIONS, Translations } from './translations';

const LANG_STORAGE_KEY = 'half-snatch-lang';

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly lang = signal<Lang>(this.loadLang());
  readonly t = computed<Translations>(() => TRANSLATIONS[this.lang()]);

  setLang(lang: Lang): void {
    this.lang.set(lang);
    try { localStorage.setItem(LANG_STORAGE_KEY, lang); } catch {}
  }

  private loadLang(): Lang {
    try {
      const v = localStorage.getItem(LANG_STORAGE_KEY);
      if (v === 'fr' || v === 'en') return v;
    } catch {}
    return 'fr';
  }
}
