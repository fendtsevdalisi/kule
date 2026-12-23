import { useEffect } from 'react';
import { Platform } from 'react-native';

// Android geri tuşu: pencere ya da ana sekme dışındaki bir sekme açıkken, uygulamadan çıkmak yerine yalnız onu kapatır.
// Yöntem: açılan her pencere/sekme tarayıcı geçmişine bir kayıt ekler; geri tuşu (WebView.goBack) o kaydı geri alır,
// 'popstate' olayında en son kaydın kapatıcısı çağrılır. Geçmiş boşsa geri tuşu normal çıkışı yapar.
const stack: (() => void)[] = [];
let ignore = 0;
let ready = false;

function init() {
  if (ready || Platform.OS !== 'web' || typeof window === 'undefined') return;
  ready = true;
  window.addEventListener('popstate', () => {
    if (ignore > 0) { ignore -= 1; return; }
    const fn = stack.pop();
    fn?.();
  });
}

function pushBack(fn: () => void): () => void {
  init();
  history.pushState({ takvimBack: true }, '');
  stack.push(fn);
  // Ekrandaki düğmeyle kapatılınca geçmiş kaydını da geri al (o sırada gelen popstate yok sayılır)
  return () => {
    const i = stack.lastIndexOf(fn);
    if (i >= 0) {
      stack.splice(i, 1);
      ignore += 1;
      history.back();
    }
  };
}

// open true iken geri tuşu close() çağırır
export function useBackClose(open: boolean, close: () => void) {
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return undefined;
    return pushBack(close);
    // close her render'da değişebilir; kapatıcı olarak ilk hâli yeterli
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}
