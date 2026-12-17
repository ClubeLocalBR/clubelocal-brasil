// ClubeLocal Brasil — script.js
// Firebase Auth + Cloud Firestore (SDK modular via CDN).
// Roda como módulo ES: abra com Live Server ou hospede (não funciona via file://).

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
  arrayUnion,
  arrayRemove
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

/* ------------------------------------------------------------------ */
/* Configuração                                                        */
/* ------------------------------------------------------------------ */
// A apiKey do Firebase Web NÃO é segredo (identifica o projeto). A proteção real
// vem das regras do Firestore (firestore.rules) e da restrição da chave por domínio.
const firebaseConfig = {
  apiKey: "AIzaSyArJU8tOvxYT2850jkg1SmmWimOHAv8Qhc",
  authDomain: "clube-local-br.firebaseapp.com",
  projectId: "clube-local-br",
  storageBucket: "clube-local-br.firebasestorage.app",
  messagingSenderId: "709252138249",
  appId: "1:709252138249:web:71a9133bf420c3e464ffd8",
  measurementId: "G-50W3ENF4ZV"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
auth.languageCode = "pt-BR"; // e-mails de verificação/reset em português

// Cache offline (funciona em várias abas). Se o navegador não suportar, usa memória.
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

const ESTADOS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];
const CATEGORIAS_SUGERIDAS = ["Padaria","Restaurante","Lanchonete","Mercado","Farmácia","Salão de beleza","Barbearia","Academia","Oficina","Pet shop","Papelaria","Loja de roupas","Serviços gerais","Artesanato"];
const TAMANHO_PAGINA = 50;
const MAX_FAVORITOS = 200;

/* ------------------------------------------------------------------ */
/* Atalhos de DOM                                                      */
/* ------------------------------------------------------------------ */
const $ = (id) => document.getElementById(id);

const el = {
  status: $("status-usuario"),
  authBox: $("auth-box"),
  appBox: $("app-box"),
  formAuth: $("form-auth"),
  campoNome: $("campo-nome"),
  nomeUsuario: $("nome-usuario"),
  email: $("email"),
  senha: $("senha"),
  btnSubmitAuth: $("btn-submit-auth"),
  btnReset: $("btn-reset"),
  msgAuth: $("msg-auth"),
  userEmail: $("user-email"),
  btnSair: $("btn-sair"),
  avisoVerif: $("aviso-verificacao"),
  btnReenviar: $("btn-reenviar"),
  btnJaVerifiquei: $("btn-ja-verifiquei"),
  painelLista: $("painel-lista"),
  painelForm: $("painel-form"),
  busca: $("busca"),
  filtroEstado: $("filtro-estado"),
  filtroCategoria: $("filtro-categoria"),
  contagem: $("contagem"),
  lista: $("lista-itens"),
  btnMais: $("btn-mais"),
  cntFav: $("cnt-fav"),
  cntMeus: $("cnt-meus"),
  tituloForm: $("titulo-form"),
  formItem: $("form-item"),
  nomeLocal: $("nome-local"),
  categoriaLocal: $("categoria-local"),
  cidadeLocal: $("cidade-local"),
  estadoLocal: $("estado-local"),
  telefoneLocal: $("telefone-local"),
  descricaoLocal: $("descricao-local"),
  cntDesc: $("cnt-desc"),
  btnSalvar: $("btn-salvar"),
  btnCancelar: $("btn-cancelar"),
  msgDb: $("msg-db"),
  sugestoes: $("sugestoes-categoria"),
  toast: $("toast"),
  ano: $("ano")
};

/* ------------------------------------------------------------------ */
/* Estado                                                              */
/* ------------------------------------------------------------------ */
let modoAuth = "login";           // "login" | "cadastro"
let abaAtual = "explorar";        // "explorar" | "favoritos" | "meus" | "cadastrar"
let itens = [];                   // documentos carregados
let favoritos = new Set();        // ids favoritados pelo usuário
let editandoId = null;            // id em edição (null = novo)
let limiteAtual = TAMANHO_PAGINA;
let unsubItens = null;
let unsubUser = null;
let temMais = false;
let toastTimer = null;

/* ------------------------------------------------------------------ */
/* Utilitários                                                         */
/* ------------------------------------------------------------------ */
function mostrarMsg(elemento, texto, tipo = "") {
  elemento.textContent = texto;
  elemento.className = "mensagem" + (tipo ? " " + tipo : "");
}

function toast(texto, tipo = "ok") {
  el.toast.textContent = texto;
  el.toast.className = "toast " + tipo;
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.toast.hidden = true; }, 3500);
}

function ocupado(botao, estaOcupado, textoOcupado) {
  if (estaOcupado) {
    botao.dataset.textoOriginal = botao.textContent;
    if (textoOcupado) botao.textContent = textoOcupado;
  } else if (botao.dataset.textoOriginal) {
    botao.textContent = botao.dataset.textoOriginal;
  }
  botao.disabled = estaOcupado;
}

function normalizar(texto) {
  return (texto || "").toString().toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function soDigitos(texto) {
  return (texto || "").replace(/\D/g, "");
}

function formatarTelefone(digitos) {
  const d = soDigitos(digitos);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}

function formatarData(ts) {
  try { return ts?.toDate ? ts.toDate().toLocaleDateString("pt-BR") : ""; }
  catch { return ""; }
}

function traduzirErro(erro) {
  const mapa = {
    "auth/invalid-email": "E-mail inválido.",
    "auth/missing-password": "Informe a senha.",
    "auth/weak-password": "Senha fraca: use pelo menos 6 caracteres.",
    "auth/email-already-in-use": "Este e-mail já está cadastrado. Tente entrar.",
    "auth/invalid-credential": "E-mail ou senha incorretos.",
    "auth/wrong-password": "E-mail ou senha incorretos.",
    "auth/user-not-found": "E-mail ou senha incorretos.",
    "auth/user-disabled": "Esta conta foi desativada.",
    "auth/too-many-requests": "Muitas tentativas. Aguarde alguns minutos e tente de novo.",
    "auth/network-request-failed": "Sem conexão com a internet.",
    "auth/operation-not-allowed": "Login por e-mail/senha não está ativado no Firebase.",
    "auth/requires-recent-login": "Por segurança, saia e entre novamente.",
    "permission-denied": "Sem permissão. Confirme seu e-mail ou verifique as regras do Firestore.",
    "unavailable": "Servidor indisponível. Tente novamente em instantes.",
    "failed-precondition": "Operação indisponível no momento. Recarregue a página."
  };
  const codigo = (erro?.code || "").replace("firestore/", "");
  return mapa[codigo] || mapa[erro?.code] || "Algo deu errado. Tente novamente.";
}

function emailVerificado() {
  return !!auth.currentUser?.emailVerified;
}

/* ------------------------------------------------------------------ */
/* Inicialização da interface                                          */
/* ------------------------------------------------------------------ */
function preencherSelects() {
  for (const uf of ESTADOS) {
    el.filtroEstado.append(new Option(uf, uf));
    el.estadoLocal.append(new Option(uf, uf));
  }
  for (const cat of CATEGORIAS_SUGERIDAS) {
    el.sugestoes.append(new Option(cat));
  }
}

function definirModoAuth(modo) {
  modoAuth = modo;
  document.querySelectorAll("#auth-box [data-modo]").forEach((b) => {
    const ativo = b.dataset.modo === modo;
    b.classList.toggle("ativa", ativo);
    b.setAttribute("aria-selected", String(ativo));
  });
  const cadastro = modo === "cadastro";
  el.campoNome.hidden = !cadastro;
  el.nomeUsuario.required = cadastro;
  el.senha.autocomplete = cadastro ? "new-password" : "current-password";
  el.btnSubmitAuth.textContent = cadastro ? "Criar conta" : "Entrar";
  el.btnReset.hidden = cadastro;
  mostrarMsg(el.msgAuth, "");
}

function definirAba(aba) {
  abaAtual = aba;
  document.querySelectorAll("#app-box [data-aba]").forEach((b) => {
    const ativo = b.dataset.aba === aba;
    b.classList.toggle("ativa", ativo);
    b.setAttribute("aria-selected", String(ativo));
  });
  const emForm = aba === "cadastrar";
  el.painelForm.hidden = !emForm;
  el.painelLista.hidden = emForm;
  if (emForm) {
    if (!editandoId) limparFormulario();
    el.nomeLocal.focus();
  } else {
    editandoId = null;
    renderizar();
  }
}

/* ------------------------------------------------------------------ */
/* Autenticação                                                        */
/* ------------------------------------------------------------------ */
async function garantirDocUsuario(user, nome) {
  // Cria users/{uid} se ainda não existir (necessário para favoritos).
  try {
    const ref = doc(db, "users", user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        nome: (nome || user.displayName || user.email.split("@")[0]).slice(0, 60),
        email: user.email,
        favoritos: [],
        criadoEm: serverTimestamp()
      });
    }
  } catch (e) {
    console.warn("Não foi possível garantir o documento do usuário:", e);
  }
}

el.formAuth.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = el.email.value.trim();
  const senha = el.senha.value;
  const nome = el.nomeUsuario.value.trim();

  if (!email || !senha) return mostrarMsg(el.msgAuth, "Preencha e-mail e senha.", "erro");
  if (senha.length < 6) return mostrarMsg(el.msgAuth, "A senha precisa ter pelo menos 6 caracteres.", "erro");
  if (modoAuth === "cadastro" && nome.length < 2) return mostrarMsg(el.msgAuth, "Informe seu nome.", "erro");

  const cadastro = modoAuth === "cadastro";
  ocupado(el.btnSubmitAuth, true, cadastro ? "Criando..." : "Entrando...");
  mostrarMsg(el.msgAuth, "");
  try {
    if (cadastro) {
      const cred = await createUserWithEmailAndPassword(auth, email, senha);
      await updateProfile(cred.user, { displayName: nome });
      await garantirDocUsuario(cred.user, nome);
      try { await sendEmailVerification(cred.user); } catch (err) { console.warn(err); }
      toast("Conta criada! Enviamos um e-mail de confirmação.");
    } else {
      const cred = await signInWithEmailAndPassword(auth, email, senha);
      await garantirDocUsuario(cred.user);
    }
    el.formAuth.reset();
  } catch (err) {
    mostrarMsg(el.msgAuth, traduzirErro(err), "erro");
  } finally {
    ocupado(el.btnSubmitAuth, false);
  }
});

el.btnReset.addEventListener("click", async () => {
  const email = el.email.value.trim();
  if (!email) return mostrarMsg(el.msgAuth, "Digite seu e-mail acima para receber o link de redefinição.", "erro");
  ocupado(el.btnReset, true);
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (err) {
    // Não revela se o e-mail existe; só avisa erros de formato/rede.
    if (["auth/invalid-email", "auth/network-request-failed", "auth/too-many-requests"].includes(err.code)) {
      ocupado(el.btnReset, false);
      return mostrarMsg(el.msgAuth, traduzirErro(err), "erro");
    }
  }
  ocupado(el.btnReset, false);
  mostrarMsg(el.msgAuth, "Se existir uma conta com esse e-mail, enviamos o link de redefinição.", "ok");
});

el.btnSair.addEventListener("click", async () => {
  try { await signOut(auth); } catch (err) { toast(traduzirErro(err), "erro"); }
});

el.btnReenviar.addEventListener("click", async () => {
  if (!auth.currentUser) return;
  ocupado(el.btnReenviar, true, "Enviando...");
  try {
    await sendEmailVerification(auth.currentUser);
    toast("E-mail de confirmação reenviado.");
  } catch (err) {
    toast(traduzirErro(err), "erro");
  } finally {
    ocupado(el.btnReenviar, false);
  }
});

el.btnJaVerifiquei.addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user) return;
  ocupado(el.btnJaVerifiquei, true, "Conferindo...");
  try {
    await user.reload();
    await user.getIdToken(true); // atualiza o token para as regras enxergarem email_verified
    atualizarAvisoVerificacao();
    toast(user.emailVerified ? "E-mail confirmado! Agora você pode cadastrar." : "Ainda não confirmado. Clique no link do e-mail.", user.emailVerified ? "ok" : "erro");
  } catch (err) {
    toast(traduzirErro(err), "erro");
  } finally {
    ocupado(el.btnJaVerifiquei, false);
  }
});

function atualizarAvisoVerificacao() {
  el.avisoVerif.hidden = emailVerificado();
}

document.querySelectorAll("#auth-box [data-modo]").forEach((b) =>
  b.addEventListener("click", () => definirModoAuth(b.dataset.modo))
);
document.querySelectorAll("#app-box [data-aba]").forEach((b) =>
  b.addEventListener("click", () => {
    if (b.dataset.aba !== "cadastrar") editandoId = null;
    definirAba(b.dataset.aba);
  })
);

/* ------------------------------------------------------------------ */
/* Listeners do Firestore                                              */
/* ------------------------------------------------------------------ */
function iniciarListeners(user) {
  pararListeners();

  unsubUser = onSnapshot(
    doc(db, "users", user.uid),
    (snap) => {
      favoritos = new Set(snap.exists() ? (snap.data().favoritos || []) : []);
      renderizar();
    },
    (err) => console.warn("users:", err)
  );

  assinarItens();
}

function assinarItens() {
  if (unsubItens) unsubItens();
  // Pedimos 1 a mais que o limite só para saber se existem mais registros.
  const q = query(collection(db, "itens"), orderBy("criadoEm", "desc"), limit(limiteAtual + 1));
  unsubItens = onSnapshot(
    q,
    (snap) => {
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      temMais = docs.length > limiteAtual;
      itens = docs.slice(0, limiteAtual);
      atualizarFiltroCategorias();
      renderizar();
    },
    (err) => {
      console.error("itens:", err);
      el.contagem.textContent = "";
      el.lista.replaceChildren(criarVazio(traduzirErro(err)));
    }
  );
}

function pararListeners() {
  if (unsubItens) { unsubItens(); unsubItens = null; }
  if (unsubUser) { unsubUser(); unsubUser = null; }
  itens = [];
  favoritos = new Set();
  limiteAtual = TAMANHO_PAGINA;
  temMais = false;
}

el.btnMais.addEventListener("click", () => {
  limiteAtual += TAMANHO_PAGINA;
  assinarItens();
});

/* ------------------------------------------------------------------ */
/* Renderização                                                        */
/* ------------------------------------------------------------------ */
function atualizarFiltroCategorias() {
  const atual = el.filtroCategoria.value;
  const cats = [...new Set(itens.map((i) => i.categoria).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "pt-BR"));
  el.filtroCategoria.replaceChildren(new Option("Todas as categorias", ""));
  for (const c of cats) el.filtroCategoria.append(new Option(c, c));
  if (cats.includes(atual)) el.filtroCategoria.value = atual;
}

function criarVazio(texto) {
  const li = document.createElement("li");
  li.className = "vazio";
  li.textContent = texto;
  return li;
}

function filtrarItens() {
  const uid = auth.currentUser?.uid;
  const termo = normalizar(el.busca.value.trim());
  const uf = el.filtroEstado.value;
  const cat = el.filtroCategoria.value;

  return itens.filter((i) => {
    if (abaAtual === "meus" && i.donoId !== uid) return false;
    if (abaAtual === "favoritos" && !favoritos.has(i.id)) return false;
    if (uf && i.estado !== uf) return false;
    if (cat && i.categoria !== cat) return false;
    if (termo) {
      const alvo = normalizar(`${i.nome} ${i.categoria} ${i.cidade} ${i.estado} ${i.descricao}`);
      if (!alvo.includes(termo)) return false;
    }
    return true;
  });
}

function renderizar() {
  const uid = auth.currentUser?.uid;
  if (!uid || abaAtual === "cadastrar") return;

  el.cntFav.textContent = String([...favoritos].filter((id) => itens.some((i) => i.id === id)).length);
  el.cntMeus.textContent = String(itens.filter((i) => i.donoId === uid).length);

  const visiveis = filtrarItens();
  el.contagem.textContent = visiveis.length === 1 ? "1 resultado" : `${visiveis.length} resultados`;
  el.btnMais.hidden = !temMais;

  if (visiveis.length === 0) {
    const textos = {
      explorar: "Nada encontrado. Que tal cadastrar o primeiro?",
      favoritos: "Você ainda não favoritou nenhum local.",
      meus: "Você ainda não cadastrou nenhum local."
    };
    el.lista.replaceChildren(criarVazio(textos[abaAtual] || "Nada encontrado."));
    return;
  }

  el.lista.replaceChildren(...visiveis.map((i) => criarCard(i, uid)));
}

function criarCard(item, uid) {
  const dono = item.donoId === uid;
  const li = document.createElement("li");
  li.className = "item";

  // Topo: título + favorito
  const topo = document.createElement("div");
  topo.className = "item-topo";

  const titulo = document.createElement("h4");
  titulo.textContent = item.nome;
  if (dono) {
    const tag = document.createElement("span");
    tag.className = "etiqueta";
    tag.textContent = "seu";
    titulo.append(tag);
  }

  const fav = document.createElement("button");
  fav.type = "button";
  fav.className = "btn-fav";
  const ehFav = favoritos.has(item.id);
  fav.textContent = ehFav ? "♥" : "♡";
  fav.setAttribute("aria-pressed", String(ehFav));
  fav.setAttribute("aria-label", ehFav ? "Remover dos favoritos" : "Adicionar aos favoritos");
  fav.addEventListener("click", () => alternarFavorito(item.id, ehFav, fav));

  topo.append(titulo, fav);
  li.append(topo);

  // Meta
  const meta = document.createElement("p");
  meta.className = "meta";
  const data = formatarData(item.criadoEm);
  meta.textContent = `${item.categoria} · ${item.cidade}/${item.estado}` + (data ? ` · ${data}` : "");
  li.append(meta);

  if (item.descricao) {
    const desc = document.createElement("p");
    desc.className = "desc";
    desc.textContent = item.descricao;
    li.append(desc);
  }

  // Ações
  const acoes = document.createElement("div");
  acoes.className = "acoes";

  const tel = soDigitos(item.telefone);
  if (tel.length >= 10) {
    const ligar = document.createElement("a");
    ligar.href = `tel:+55${tel}`;
    ligar.textContent = "📞 " + formatarTelefone(tel);
    ligar.className = "muted";

    const zap = document.createElement("a");
    zap.href = `https://wa.me/55${tel}`;
    zap.target = "_blank";
    zap.rel = "noopener noreferrer";
    zap.textContent = "WhatsApp";
    zap.className = "muted";

    acoes.append(ligar, zap);
  }

  if (dono) {
    const editar = document.createElement("button");
    editar.type = "button";
    editar.className = "secundario pequeno";
    editar.textContent = "Editar";
    editar.addEventListener("click", () => iniciarEdicao(item));

    const excluir = document.createElement("button");
    excluir.type = "button";
    excluir.className = "perigo pequeno";
    excluir.textContent = "Excluir";
    excluir.addEventListener("click", () => excluirItem(item, excluir));

    acoes.append(editar, excluir);
  }

  if (acoes.childElementCount) li.append(acoes);
  return li;
}

[el.busca, el.filtroEstado, el.filtroCategoria].forEach((c) => c.addEventListener("input", renderizar));

/* ------------------------------------------------------------------ */
/* Favoritos                                                           */
/* ------------------------------------------------------------------ */
async function alternarFavorito(id, jaFavorito, botao) {
  const user = auth.currentUser;
  if (!user) return;
  if (!jaFavorito && favoritos.size >= MAX_FAVORITOS) {
    return toast(`Limite de ${MAX_FAVORITOS} favoritos atingido.`, "erro");
  }
  botao.disabled = true;
  try {
    await garantirDocUsuario(user);
    await updateDoc(doc(db, "users", user.uid), {
      favoritos: jaFavorito ? arrayRemove(id) : arrayUnion(id)
    });
  } catch (err) {
    toast(traduzirErro(err), "erro");
  } finally {
    botao.disabled = false;
  }
}

/* ------------------------------------------------------------------ */
/* Formulário: criar / editar / excluir                                */
/* ------------------------------------------------------------------ */
function limparFormulario() {
  editandoId = null;
  el.formItem.reset();
  el.cntDesc.textContent = "0";
  el.tituloForm.textContent = "Cadastrar estabelecimento";
  el.btnSalvar.textContent = "Salvar";
  mostrarMsg(el.msgDb, "");
}

function iniciarEdicao(item) {
  editandoId = item.id;
  definirAba("cadastrar");
  el.tituloForm.textContent = "Editar estabelecimento";
  el.btnSalvar.textContent = "Salvar alterações";
  el.nomeLocal.value = item.nome || "";
  el.categoriaLocal.value = item.categoria || "";
  el.cidadeLocal.value = item.cidade || "";
  el.estadoLocal.value = item.estado || "";
  el.telefoneLocal.value = formatarTelefone(item.telefone);
  el.descricaoLocal.value = item.descricao || "";
  el.cntDesc.textContent = String(el.descricaoLocal.value.length);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

el.descricaoLocal.addEventListener("input", () => {
  el.cntDesc.textContent = String(el.descricaoLocal.value.length);
});

el.telefoneLocal.addEventListener("input", () => {
  const d = soDigitos(el.telefoneLocal.value).slice(0, 11);
  el.telefoneLocal.value = d.length >= 10 ? formatarTelefone(d) : d;
});

el.btnCancelar.addEventListener("click", () => {
  limparFormulario();
  definirAba("explorar");
});

el.formItem.addEventListener("submit", async (e) => {
  e.preventDefault();
  const user = auth.currentUser;
  if (!user) return mostrarMsg(el.msgDb, "Faça login para continuar.", "erro");
  if (!emailVerificado()) return mostrarMsg(el.msgDb, "Confirme seu e-mail antes de cadastrar.", "erro");

  const dados = {
    nome: el.nomeLocal.value.trim(),
    categoria: el.categoriaLocal.value.trim(),
    cidade: el.cidadeLocal.value.trim(),
    estado: el.estadoLocal.value,
    telefone: soDigitos(el.telefoneLocal.value),
    descricao: el.descricaoLocal.value.trim()
  };

  // Validação (espelha as regras do Firestore).
  if (dados.nome.length < 2) return mostrarMsg(el.msgDb, "Informe o nome (mín. 2 letras).", "erro");
  if (dados.categoria.length < 2) return mostrarMsg(el.msgDb, "Informe a categoria.", "erro");
  if (dados.cidade.length < 2) return mostrarMsg(el.msgDb, "Informe a cidade.", "erro");
  if (!ESTADOS.includes(dados.estado)) return mostrarMsg(el.msgDb, "Escolha o estado (UF).", "erro");
  if (dados.telefone && ![10, 11].includes(dados.telefone.length)) {
    return mostrarMsg(el.msgDb, "Telefone inválido. Use DDD + número.", "erro");
  }

  ocupado(el.btnSalvar, true, "Salvando...");
  mostrarMsg(el.msgDb, "");
  try {
    if (editandoId) {
      await updateDoc(doc(db, "itens", editandoId), { ...dados, atualizadoEm: serverTimestamp() });
      toast("Alterações salvas.");
    } else {
      await addDoc(collection(db, "itens"), {
        ...dados,
        donoId: user.uid,
        criadoEm: serverTimestamp(),
        atualizadoEm: serverTimestamp()
      });
      toast("Cadastrado com sucesso!");
    }
    limparFormulario();
    definirAba("meus");
  } catch (err) {
    console.error(err);
    mostrarMsg(el.msgDb, traduzirErro(err), "erro");
  } finally {
    ocupado(el.btnSalvar, false);
  }
});

async function excluirItem(item, botao) {
  if (!confirm(`Excluir "${item.nome}"? Esta ação não pode ser desfeita.`)) return;
  botao.disabled = true;
  try {
    await deleteDoc(doc(db, "itens", item.id));
    toast("Excluído.");
  } catch (err) {
    toast(traduzirErro(err), "erro");
    botao.disabled = false;
  }
}

/* ------------------------------------------------------------------ */
/* Sessão                                                              */
/* ------------------------------------------------------------------ */
onAuthStateChanged(auth, (user) => {
  if (user) {
    el.status.textContent = `Olá, ${user.displayName || user.email.split("@")[0]}!`;
    el.userEmail.textContent = user.email;
    el.authBox.hidden = true;
    el.appBox.hidden = false;
    atualizarAvisoVerificacao();
    limparFormulario();
    definirAba("explorar");
    iniciarListeners(user);
  } else {
    pararListeners();
    el.status.textContent = "Você não está logado.";
    el.userEmail.textContent = "";
    el.appBox.hidden = true;
    el.authBox.hidden = false;
    el.lista.replaceChildren();
    definirModoAuth("login");
  }
});

preencherSelects();
definirModoAuth("login");
el.ano.textContent = new Date().getFullYear();
