// Firebase konsolundan (Proje ayarları > Web uygulaması) alınan değerler.
// Boş bırakılırsa uygulama yalnız bu cihazda kayıt tutar, bulut eşitleme kapalı kalır.
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

export const syncEnabled = !!firebaseConfig.apiKey && !!firebaseConfig.projectId;
