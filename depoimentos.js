const CHAVE_DEPOIMENTOS = "titanfit_depoimentos";

function criarElemento(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

// ===== IMAGEM =====
function processarImagem(imagem) {
  const escala = Math.min(
    1,
    600 / Math.max(imagem.naturalWidth, imagem.naturalHeight),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(imagem.naturalWidth * escala));
  canvas.height = Math.max(1, Math.round(imagem.naturalHeight * escala));
  const contexto = canvas.getContext("2d");
  if (!contexto) throw new Error("Não foi possível processar a imagem.");
  contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.7);
}

function lerFotoComFileReader(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => {
      const imagem = new Image();
      imagem.onload = () => {
        try {
          resolve(processarImagem(imagem));
        } catch (erro) {
          reject(erro);
        }
      };
      imagem.onerror = () =>
        reject(new Error("Não foi possível carregar a imagem selecionada."));
      imagem.src = String(leitor.result);
    };
    leitor.onerror = () =>
      reject(new Error("Não foi possível ler a imagem selecionada."));
    leitor.readAsDataURL(arquivo);
  });
}

function lerFoto(arquivo) {
  return new Promise((resolve, reject) => {
    if (!arquivo) {
      resolve(null);
      return;
    }

    let url;
    try {
      url = URL.createObjectURL(arquivo);
    } catch (erro) {
      lerFotoComFileReader(arquivo).then(resolve, reject);
      return;
    }

    const imagem = new Image();
    imagem.onload = () => {
      URL.revokeObjectURL(url);
      try {
        resolve(processarImagem(imagem));
      } catch (erro) {
        reject(erro);
      }
    };
    imagem.onerror = () => {
      URL.revokeObjectURL(url);
      lerFotoComFileReader(arquivo).then(resolve, reject);
    };
    imagem.src = url;
  });
}

// ===== TEXTO =====
function normalizarTexto(texto) {
  return texto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function interpretarComandoRemocao(texto) {
  const comando = normalizarTexto(texto);
  if (comando === "remover comentario") {
    return { remover: true, nome: null };
  }

  const correspondencia = comando.match(/^@(.+?)\s+remover comentario$/);
  return correspondencia
    ? { remover: true, nome: correspondencia[1].trim() }
    : { remover: false, nome: null };
}

// ===== ARMAZENAMENTO =====
function lerDepoimentos() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_DEPOIMENTOS)) || [];
  } catch (erro) {
    return [];
  }
}

function salvarDepoimentos(depoimentos) {
  try {
    localStorage.setItem(CHAVE_DEPOIMENTOS, JSON.stringify(depoimentos));
    return true;
  } catch (erro) {
    return false;
  }
}

// ===== CARTÕES =====
function criarDepoimento(dados, animar) {
  const card = criarElemento(
    "figure",
    `depoimento${animar ? " depoimento_novo" : ""}`,
  );
  const estrelas = criarElemento("div", "estrelas");
  estrelas.setAttribute("aria-label", `${dados.nota} estrelas`);
  estrelas.textContent = "★".repeat(dados.nota);

  if (dados.nota < 5) {
    estrelas.append(
      criarElemento("span", "estrelas_apagadas", "★".repeat(5 - dados.nota)),
    );
  }

  const texto = criarElemento("blockquote", "", dados.opiniao);
  const conteudo = criarElemento("div", "depoimento_conteudo");
  conteudo.append(texto);

  const legenda = criarElemento("figcaption");
  legenda.append(
    criarElemento("strong", "", dados.nome),
    " · aluno(a)",
  );

  const cabecalho = criarElemento("div", "depoimento_cabecalho");
  cabecalho.append(legenda, estrelas);

  if (dados.foto) {
    conteudo.classList.add("depoimento_conteudo_com_foto");
    const botaoFoto = criarElemento("button", "depoimento_foto_botao");
    botaoFoto.type = "button";
    botaoFoto.setAttribute(
      "aria-label",
      `Ampliar foto enviada por ${dados.nome}`,
    );
    const foto = criarElemento("img", "foto-feedback");
    foto.src = dados.foto;
    foto.alt = `Foto enviada por ${dados.nome}`;
    botaoFoto.append(foto);
    conteudo.append(botaoFoto);
  }

  card.append(cabecalho, conteudo);
  return card;
}

// ===== VISUALIZADOR =====
function criarVisualizador() {
  const dialog = criarElemento("dialog", "visualizador_foto");
  dialog.setAttribute("aria-label", "Visualização ampliada da foto");

  const cabecalho = criarElemento("div", "visualizador_foto_cabecalho");
  const marca = criarElemento("div", "logo visualizador_foto_logo");
  marca.append("TITAN ");
  marca.append(criarElemento("span", "", "FIT"));

  const acoes = criarElemento("div", "visualizador_foto_acoes");
  const fechar = criarElemento("button", "visualizador_foto_fechar", "×");
  fechar.type = "button";
  fechar.setAttribute("aria-label", "Fechar visualização da foto");
  acoes.append(fechar);
  cabecalho.append(marca, acoes);

  const imagem = document.createElement("img");
  dialog.append(cabecalho, imagem);
  document.body.append(dialog);

  return { dialog, fechar, imagem };
}

// ===== INICIALIZAÇÃO =====
function iniciarDepoimentos(pagina) {
  const lista = pagina.querySelector(".depoimentos");
  const botaoVerMais = pagina.querySelector("#botaoVerMais");
  const botaoVoltar = pagina.querySelector("#botaoVoltar");
  const formulario = pagina.querySelector("#formDepoimento");
  const campoNome = pagina.querySelector("#campoNome");
  const campoOpiniao = pagina.querySelector("#campoOpiniao");
  const contador = pagina.querySelector("#contadorOpiniao");
  const mensagem = pagina.querySelector("#mensagemFormulario");
  const campoFoto = pagina.querySelector("#foto");
  const nomeFoto = pagina.querySelector("#nomeFoto");

  if (
    !lista ||
    !botaoVerMais ||
    !botaoVoltar ||
    !formulario ||
    !campoNome ||
    !campoOpiniao ||
    !contador ||
    !mensagem ||
    !campoFoto ||
    !nomeFoto
  ) return;

  campoFoto.addEventListener("change", () => {
    nomeFoto.textContent =
      campoFoto.files[0]?.name || "Nenhum arquivo escolhido";
  });
  formulario.addEventListener("reset", () => {
    nomeFoto.textContent = "Nenhum arquivo escolhido";
  });

  const visualizador = criarVisualizador();
  visualizador.fechar.addEventListener("click", () =>
    visualizador.dialog.close(),
  );
  visualizador.dialog.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") visualizador.dialog.close();
  });
  visualizador.dialog.addEventListener("click", (evento) => {
    if (evento.target === visualizador.dialog) visualizador.dialog.close();
  });

  lista.addEventListener("click", (evento) => {
    if (!(evento.target instanceof Element)) return;
    const botao = evento.target.closest(".depoimento_foto_botao");
    if (!(botao instanceof HTMLButtonElement)) return;
    const foto = botao.querySelector("img");
    if (!foto) return;

    visualizador.imagem.src = foto.src;
    visualizador.imagem.alt = foto.alt;
    visualizador.dialog.showModal();
  });

  let limiteExibido = 3;

  function atualizarPagina() {
    const depoimentos = lerDepoimentos().slice().reverse();
    const exibidos = depoimentos.slice(0, limiteExibido);
    lista.replaceChildren(
      ...exibidos.map((dados) => criarDepoimento(dados, false)),
    );
    botaoVerMais.hidden =
      limiteExibido >= depoimentos.length || depoimentos.length <= 3;
    botaoVoltar.hidden = limiteExibido <= 3;
  }

  atualizarPagina();
  botaoVerMais.addEventListener("click", () => {
    limiteExibido = lerDepoimentos().length;
    atualizarPagina();
  });
  botaoVoltar.addEventListener("click", () => {
    limiteExibido = 3;
    atualizarPagina();
  });

  function ajustarAlturaOpiniao() {
    campoOpiniao.style.height = "auto";
    campoOpiniao.style.height = `${campoOpiniao.scrollHeight}px`;
  }

  campoOpiniao.addEventListener("input", () => {
    contador.textContent = `${campoOpiniao.value.length}/160`;
    ajustarAlturaOpiniao();
  });
  ajustarAlturaOpiniao();

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const nome = campoNome.value.trim();
    const opiniao = campoOpiniao.value.trim();
    const nota = formulario.querySelector('input[name="nota"]:checked');
    const comando = interpretarComandoRemocao(opiniao);

    if (comando.remover) {
      const salvos = lerDepoimentos();
      const nomeNormalizado =
        comando.nome ||
        (salvos.length ? normalizarTexto(salvos[salvos.length - 1].nome) : null);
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
        if (!salvarDepoimentos(salvos)) {
          mensagem.textContent =
            "Não foi possível salvar a remoção no armazenamento do navegador.";
          return;
        }
      }

      const card = [...lista.querySelectorAll(".depoimento")].find((item) => {
        const nomeCard = item.querySelector("figcaption strong");
        return (
          nomeCard &&
          normalizarTexto(nomeCard.textContent) === nomeNormalizado
        );
      });
      if (card) card.remove();

      mensagem.textContent =
        card || indiceRemovido >= 0
          ? "Comentário removido."
          : "Nenhum comentário encontrado.";
      limiteExibido = 3;
      atualizarPagina();
      formulario.reset();
      contador.textContent = "0/160";
      ajustarAlturaOpiniao();
      return;
    }

    if (!nome) {
      mensagem.textContent = "Digite seu nome.";
      campoNome.focus();
      return;
    }
    if (!nota) {
      mensagem.textContent = "Escolha de 1 a 5 estrelas.";
      return;
    }
    if (!opiniao) {
      mensagem.textContent = "Escreva sua opinião.";
      campoOpiniao.focus();
      return;
    }

    mensagem.textContent = "";
    let foto;
    try {
      foto = await lerFoto(campoFoto.files[0]);
    } catch (erro) {
      mensagem.textContent = "Não foi possível ler a imagem selecionada.";
      return;
    }

    const novo = { nome, nota: Number(nota.value), opiniao, foto };
    const salvos = lerDepoimentos();
    salvos.push(novo);
    if (!salvarDepoimentos(salvos)) {
      mensagem.textContent =
        "Não foi possível salvar o depoimento. Verifique o espaço disponível no navegador.";
      return;
    }

    limiteExibido = 3;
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

const paginaDepoimentos = document.querySelector(".pagina_academia");
if (paginaDepoimentos) iniciarDepoimentos(paginaDepoimentos);
