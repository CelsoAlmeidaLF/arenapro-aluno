// ArenaPro • configuração do Firebase
// Os DOIS projetos (arenapro-aluno e arenapro-gestao) devem usar a MESMA configuração:
// é o mesmo banco Firestore que faz os apps conversarem.
// Onde pegar: Console do Firebase > Configurações do projeto > Seus apps > App da Web > Configuração.
// Deixe null para rodar sem servidor (Gestão salva só no aparelho; Aluno abre em modo demonstração).
window.ARENAPRO_FIREBASE = null;
/* Exemplo:
window.ARENAPRO_FIREBASE = {
  apiKey: "AIza...",
  authDomain: "arenapro-xxxx.firebaseapp.com",
  projectId: "arenapro-xxxx",
  storageBucket: "arenapro-xxxx.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:abc123"
};
*/
