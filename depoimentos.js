/* ===== DEPOIMENTOS: formulário, estrelas e salvamento ===== */

// Chave usada no localStorage para identificar todos os depoimentos deste projeto.
const CHAVE_DEPOIMENTOS = "titanfit_depoimentos";

// Remove espaços, coloca o texto em minúsculas e tira acentos para comparações consistentes.
function normalizarTexto(texto) {
  return texto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// Identifica comandos especiais digitados no campo de opinião.
// "remover comentario" remove o último cadastro e "@Nome remover comentario" remove o nome informado.
function interpretarComandoRemocao(texto) {
  const comando = normalizarTexto(texto);
  const prefixo = "@";
  const acao = "remover comentario";

  if (comando === acao) return { remover: true, nome: null };

  const correspondencia = comando.match(/^@(.+?)\s+remover comentario$/);
  if (correspondencia) {
    return { remover: true, nome: correspondencia[1].trim() };
  }

  if (comando.startsWith(prefixo)) return { remover: false, nome: null };
  return { remover: false, nome: null };
}

// Recupera a lista de depoimentos salva pelo navegador.
// Se não houver dados válidos ou ocorrer algum erro, inicia com uma lista vazia.
function lerDepoimentos() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_DEPOIMENTOS)) || [];
  } catch (erro) {
    return [];
  }
}

// Converte a lista para texto JSON e salva no localStorage do navegador.
function salvarDepoimentos(depoimentos) {
  try {
    localStorage.setItem(CHAVE_DEPOIMENTOS, JSON.stringify(depoimentos));
  } catch (erro) {
    // sem localStorage: o depoimento aparece, mas não fica salvo
  }
}

// Monta um card visual de depoimento usando elementos HTML criados pelo JavaScript.
function criarDepoimento(dados, animar) {
  const card = document.createElement("figure");
  card.className = "depoimento" + (animar ? " depoimento_novo" : "");

  // Cria a área das estrelas e exibe a avaliação usando caracteres cheios e vazios.
  const estrelas = document.createElement("div");
  estrelas.className = "estrelas";
  estrelas.setAttribute("aria-label", `${dados.nota} estrelas`);
  estrelas.textContent = "★".repeat(dados.nota);

  if (dados.nota < 5) {
    const apagadas = document.createElement("span");
    apagadas.className = "estrelas_apagadas";
    apagadas.textContent = "★".repeat(5 - dados.nota);
    estrelas.append(apagadas);
  }

  const texto = document.createElement("blockquote");
  texto.textContent = dados.opiniao;

  const legenda = document.createElement("figcaption");
  const nome = document.createElement("strong");
  nome.textContent = dados.nome;
  legenda.append(nome, " · aluno(a)");

  // Organiza estrelas, opinião e nome dentro do cartão.
  card.append(estrelas, texto, legenda);

  if (dados.foto) {
    const foto = document.createElement("img");
    foto.className = "foto-feedback";
    foto.src = dados.foto;
    foto.alt = `Foto enviada por ${dados.nome}`;
    card.insertBefore(foto, legenda);
  }
  return card;
}

// Inicializa todos os comportamentos da seção de depoimentos desta página.
function iniciarDepoimentos(pagina) {
  // Busca os elementos da interface necessários para mostrar e cadastrar depoimentos.
  const lista = pagina.querySelector(".depoimentos");
  const botaoVerMais = pagina.querySelector("#botaoVerMais");
  const formulario = pagina.querySelector("#formDepoimento");
  const campoNome = pagina.querySelector("#campoNome");
  const campoOpiniao = pagina.querySelector("#campoOpiniao");
  const contador = pagina.querySelector("#contadorOpiniao");
  const mensagem = pagina.querySelector("#mensagemFormulario");
  if (
    !lista ||
    !botaoVerMais ||
    !formulario ||
    !campoNome ||
    !campoOpiniao ||
    !contador ||
    !mensagem
  )
    return;

  // Indica quantos cartões já foram exibidos para controlar o botão "Ver mais".
  let inicioPagina = 0;

  // Atualiza a lista exibida. slice().reverse() mostra primeiro os depoimentos mais novos.
  const atualizarPagina = () => {
    const depoimentos = lerDepoimentos().slice().reverse();
    const paginaAtual = depoimentos.slice(inicioPagina, inicioPagina + 3);

    lista.replaceChildren(
      ...paginaAtual.map((dados) => criarDepoimento(dados, false)),
    );

    botaoVerMais.hidden = inicioPagina + 3 >= depoimentos.length;
  };

  // Carrega imediatamente os primeiros três depoimentos ao abrir a página.
  atualizarPagina();

  // Ao clicar em "Ver mais", acrescenta três cartões à página atual.
  botaoVerMais.addEventListener("click", () => {
    const depoimentos = lerDepoimentos();
    inicioPagina += 3;
    atualizarPagina();

    if (inicioPagina + 3 >= depoimentos.length) {
      botaoVerMais.hidden = true;
    }
  });

  // Ajusta automaticamente a altura do campo de opinião ao seu conteúdo.
  const ajustarAlturaOpiniao = () => {
    campoOpiniao.style.height = "auto";
    campoOpiniao.style.height = `${campoOpiniao.scrollHeight}px`;
  };

  // Atualiza o contador de caracteres e redimensiona o campo enquanto o usuário digita.
  campoOpiniao.addEventListener("input", () => {
    contador.textContent = `${campoOpiniao.value.length}/160`;
    ajustarAlturaOpiniao();
  });
  ajustarAlturaOpiniao();

  // Intercepta o envio do formulário para processar o cadastro ou remoção sem recarregar a página.
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const nome = campoNome.value.trim();
    const opiniao = campoOpiniao.value.trim();
    const notaMarcada = formulario.querySelector('input[name="nota"]:checked');
    const comandoRemocao = interpretarComandoRemocao(opiniao);

    // Se o texto da opinião for um comando de remoção, tenta apagar o depoimento correspondente.
    if (comandoRemocao.remover) {
      const salvos = lerDepoimentos();
      const nomeNormalizado =
        comandoRemocao.nome ||
        (salvos.length > 0
          ? normalizarTexto(salvos[salvos.length - 1].nome)
          : null);
      let indiceRemovido = -1;

      if (nomeNormalizado !== null) {
        for (let indice = salvos.length - 1; indice >= 0; indice--) {
          if (normalizarTexto(salvos[indice].nome) === nomeNormalizado) {
            indiceRemovido = indice;
            break;
          }
        }
      }

      if (indiceRemovido >= 0) {
        salvos.splice(indiceRemovido, 1);
        salvarDepoimentos(salvos);
      }

      // Também remove o cartão da tela, caso ele esteja entre os depoimentos visíveis.
      const card = Array.from(lista.querySelectorAll(".depoimento")).find(
        (item) => {
          const nomeCard = item.querySelector("figcaption strong");
          return (
            nomeCard &&
            normalizarTexto(nomeCard.textContent) === nomeNormalizado
          );
        },
      );

      if (card) card.remove();

      mensagem.textContent =
        card || indiceRemovido >= 0
          ? "Comentário removido."
          : "Nenhum comentário encontrado.";
      inicioPagina = 0;
      atualizarPagina();
      formulario.reset();
      contador.textContent = "0/160";
      ajustarAlturaOpiniao();
      return;
    }

    // Validações: impedem o envio quando nome, nota ou opinião estiverem vazios.
    if (!nome) {
      mensagem.textContent = "Digite seu nome.";
      campoNome.focus();
      return;
    }
    if (!notaMarcada) {
      mensagem.textContent = "Escolha de 1 a 5 estrelas.";
      return;
    }
    if (!opiniao) {
      mensagem.textContent = "Escreva sua opinião.";
      campoOpiniao.focus();
      return;
    }

    mensagem.textContent = "";

    // Monta o novo objeto de depoimento e grava o cadastro no localStorage.
    const foto = await lerFoto(formulario.querySelector("#foto").files[0]);
    const novo = { nome, nota: Number(notaMarcada.value), opiniao, foto };
    const salvos = lerDepoimentos();
    salvos.push(novo);
    salvarDepoimentos(salvos);

    // Reinicia a listagem para mostrar o cadastro mais recente no início.
    inicioPagina = 0;
    atualizarPagina();
    const card = lista.firstElementChild;
    if (card) {
      card.classList.add("depoimento_novo");
      card.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    formulario.reset();
    contador.textContent = "0/160";
    ajustarAlturaOpiniao();
  });
}

// Localiza o conteúdo principal da página antes de iniciar o módulo de depoimentos.
const paginaDepoimentos = document.querySelector(".pagina_academia");

// Só executa a inicialização quando a página contém a estrutura necessária.
if (paginaDepoimentos) {
  iniciarDepoimentos(paginaDepoimentos);
}
