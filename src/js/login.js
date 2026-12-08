import { mostrarErro, limparErro } from './components/fieldError.js';
import { CHAVE_SESSAO } from './config/session.js';
import { CHAVE_USUARIOS, inicializarSeedData, obterDados } from './services/storageService.js';

inicializarSeedData();

const form = document.querySelector('#login-form');
const inputUsuario = document.querySelector('#usuario');
const inputSenha = document.querySelector('#senha');
const selectPerfil = document.querySelector('#perfil');

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const usuario = inputUsuario.value.trim();
  const senha = inputSenha.value;
  const perfil = selectPerfil.value;
  limparErro(inputUsuario);
  limparErro(inputSenha);

  let valido = true;
  if (!usuario) { mostrarErro(inputUsuario, 'Informe o usuário.'); valido = false; }
  if (!senha) { mostrarErro(inputSenha, 'Informe a senha.'); valido = false; }
  if (!valido) return;

  const conta = obterDados(CHAVE_USUARIOS).find((item) => (
    item.usuario === usuario && item.senha === senha && item.perfil === perfil
  ));
  if (!conta) {
    mostrarErro(inputUsuario, 'Usuário, senha ou perfil incorretos.');
    return;
  }

    sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(conta));

  if (conta.perfil === 'aluno') {
    window.location.replace('/src/pages/aluno.html');
  } else if (conta.perfil === 'coordenador') {
    window.location.replace('/src/pages/coord.html');
  } else if (conta.perfil === 'professor') {
    window.location.replace('/src/pages/prof.html');
  } else {
    sessionStorage.removeItem(CHAVE_SESSAO);
    mostrarErro(inputUsuario, 'Perfil de usuário inválido.');
  }
});

inputUsuario.addEventListener('input', () => limparErro(inputUsuario));
inputSenha.addEventListener('input', () => limparErro(inputSenha));

const botaoEsqueciSenha = document.querySelector('#btn-esqueci-senha');
const modalRecuperarSenha = document.querySelector('#modal-recuperar-senha');
const formRecuperarSenha = document.querySelector('#form-recuperar-senha');
const identificadorRecuperacao = document.querySelector('#recuperar-identificador');
const mensagemRecuperacao = document.querySelector('#recuperar-senha-mensagem');

const fecharModalRecuperacao = () => {
  modalRecuperarSenha?.close();
  formRecuperarSenha?.reset();
  mensagemRecuperacao.textContent = '';
  mensagemRecuperacao.classList.remove('senha-dialog_mensagem--sucesso');
};

botaoEsqueciSenha?.addEventListener('click', () => {
  mensagemRecuperacao.textContent = '';
  mensagemRecuperacao.classList.remove('senha-dialog_mensagem--sucesso');
  modalRecuperarSenha?.showModal();
  identificadorRecuperacao?.focus();
});

document.querySelector('#btn-fechar-recuperar-senha')?.addEventListener('click', fecharModalRecuperacao);
document.querySelector('#btn-cancelar-recuperar-senha')?.addEventListener('click', fecharModalRecuperacao);

formRecuperarSenha?.addEventListener('submit', (event) => {
  event.preventDefault();
  const identificador = identificadorRecuperacao.value.trim().toLocaleLowerCase();
  if (!identificador) {
    mensagemRecuperacao.textContent = 'Informe seu usuário ou e-mail.';
    mensagemRecuperacao.classList.remove('senha-dialog_mensagem--sucesso');
    identificadorRecuperacao.focus();
    return;
  }

  const usuarios = obterDados(CHAVE_USUARIOS);
  const alunos = obterDados('educon_alunos');
  const professores = obterDados('educon_professores');
  const conta = usuarios.find((usuario) => {
    const usuarioNormalizado = usuario.usuario?.toLocaleLowerCase();
    const aluno = alunos.find((item) => item.matricula === usuario.matricula);
    const professor = professores.find((item) => item.id === usuario.professorId);
    return usuarioNormalizado === identificador
      || aluno?.email?.toLocaleLowerCase() === identificador
      || professor?.email?.toLocaleLowerCase() === identificador
      || usuario?.email?.toLocaleLowerCase() === identificador;
  });

  if (!conta) {
    mensagemRecuperacao.textContent = 'Não encontramos uma conta com esses dados.';
    mensagemRecuperacao.classList.remove('senha-dialog_mensagem--sucesso');
    return;
  }

  const solicitacoes = JSON.parse(localStorage.getItem('educon_solicitacoes_senha') || '[]');
  const solicitacao = {
    id: crypto.randomUUID(),
    usuario: conta.usuario,
    perfil: conta.perfil,
    solicitadaEm: new Date().toISOString(),
    status: 'pendente'
  };
  const jaPendente = solicitacoes.some((item) => item.usuario === conta.usuario && item.status === 'pendente');
  if (!jaPendente) localStorage.setItem('educon_solicitacoes_senha', JSON.stringify([solicitacao, ...solicitacoes]));

  mensagemRecuperacao.textContent = 'Solicitação registrada. A coordenação poderá redefinir seu acesso.';
  mensagemRecuperacao.classList.add('senha-dialog_mensagem--sucesso');
  document.querySelector('.senha-dialog_enviar').disabled = true;
  window.setTimeout(() => {
    document.querySelector('.senha-dialog_enviar').disabled = false;
  }, 800);
});
