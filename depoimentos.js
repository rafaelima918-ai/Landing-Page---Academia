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

// ===== API =====
async function solicitarApi(url, opcoes = {}) {
  const resposta = await fetch(url, {
    credentials: "same-origin",
    ...opcoes,
  });

  let dados;
  try {
    dados = await resposta.json();
  } catch (erro) {
    throw new Error("Não foi possível processar a resposta do servidor.");
  }

  if (!resposta.ok) {
    throw new Error(dados.erro || "Não foi possível acessar o servidor.");
  }
  return dados;
}

async function buscarDepoimentos() {
  const dados = await solicitarApi("/api/depoimentos?limit=100");
  if (!Array.isArray(dados.depoimentos)) {
    throw new Error("Resposta inválida do servidor.");
  }
  return dados.depoimentos;
}

async function enviarDepoimento(dados) {
  return solicitarApi("/api/depoimentos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dados),
  });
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

<<<<<<< HEAD
  const visualizador = criarVisualizador();
  visualizador.fechar.addEventListener("click", () =>
    visualizador.dialog.close(),
  );
  visualizador.dialog.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") visualizador.dialog.close();
  });
  visualizador.dialog.addEventListener("click", (evento) => {
    if (evento.target === visualizador.dialog) visualizador.dialog.close();
=======
  const visualizadorFoto = document.createElement("dialog");
  visualizadorFoto.className = "visualizador_foto";
  visualizadorFoto.setAttribute("aria-label", "Visualização ampliada da foto");

  const cabecalhoVisualizador = document.createElement("div");
  cabecalhoVisualizador.className = "visualizador_foto_cabecalho";

  const marcaVisualizador = document.createElement("div");
  marcaVisualizador.className = "logo visualizador_foto_logo";
  marcaVisualizador.append("TITAN ");

  const destaqueMarca = document.createElement("span");
  destaqueMarca.textContent = "FIT";
  marcaVisualizador.append(destaqueMarca);

  const acoesVisualizador = document.createElement("div");
  acoesVisualizador.className = "visualizador_foto_acoes";

  const botaoFecharFoto = document.createElement("button");
  botaoFecharFoto.className = "visualizador_foto_fechar";
  botaoFecharFoto.type = "button";
  botaoFecharFoto.setAttribute("aria-label", "Fechar visualização da foto");
  botaoFecharFoto.textContent = "×";

  acoesVisualizador.append(botaoFecharFoto);
  cabecalhoVisualizador.append(marcaVisualizador, acoesVisualizador);

  const imagemAmpliada = document.createElement("img");
  const mensagemDownload = document.createElement("p");
  mensagemDownload.className = "visualizador_foto_mensagem";
  mensagemDownload.setAttribute("aria-live", "polite");
  mensagemDownload.hidden = true;
  visualizadorFoto.append(cabecalhoVisualizador, imagemAmpliada, mensagemDownload);
  document.body.append(visualizadorFoto);

  botaoFecharFoto.addEventListener("click", () => visualizadorFoto.close());
  visualizadorFoto.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") visualizadorFoto.close();
  });
  visualizadorFoto.addEventListener("click", (evento) => {
    if (evento.target === visualizadorFoto) visualizadorFoto.close();
>>>>>>> bd3230b2c92d427e11f47bab77091a3babddd599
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
  let depoimentos = [];

  async function atualizarPagina() {
    try {
      depoimentos = await buscarDepoimentos();
    } catch (erro) {
      mensagem.textContent =
        erro.message || "Não foi possível carregar os depoimentos.";
      return false;
    }

    const exibidos = depoimentos.slice(0, limiteExibido);
    lista.replaceChildren(
      ...exibidos.map((dados) => criarDepoimento(dados, false)),
    );
    botaoVerMais.hidden =
      limiteExibido >= depoimentos.length || depoimentos.length <= 3;
    botaoVoltar.hidden = limiteExibido <= 3;
    return true;
  }

  atualizarPagina();
  botaoVerMais.addEventListener("click", () => {
    limiteExibido = depoimentos.length;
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
    const botaoEnviar = formulario.querySelector('button[type="submit"]');
    botaoEnviar.disabled = true;
    let foto;
    try {
      foto = await lerFoto(campoFoto.files[0]);
    } catch (erro) {
      mensagem.textContent = "Não foi possível ler a imagem selecionada.";
      botaoEnviar.disabled = false;
      return;
    }

    const novo = { nome, nota: Number(nota.value), opiniao, foto };
    try {
      await enviarDepoimento(novo);
    } catch (erro) {
      mensagem.textContent =
        erro.message || "Não foi possível salvar o depoimento.";
      botaoEnviar.disabled = false;
      return;
    }

    limiteExibido = 3;
    await atualizarPagina();
    const card = lista.firstElementChild;
    if (card) {
      card.classList.add("depoimento_novo");
      card.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    formulario.reset();
    contador.textContent = "0/160";
    ajustarAlturaOpiniao();
    botaoEnviar.disabled = false;
  });
}

const paginaDepoimentos = document.querySelector(".pagina_academia");
if (paginaDepoimentos) iniciarDepoimentos(paginaDepoimentos);
