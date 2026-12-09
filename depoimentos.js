/* ===== DEPOIMENTOS: formulário, estrelas e salvamento ===== */

// Chave usada no localStorage para identificar todos os depoimentos deste projeto.
const CHAVE_DEPOIMENTOS = "titanfit_depoimentos";

function processarImagem(img) {
  const escala = Math.min(
    1,
    600 / Math.max(img.naturalWidth, img.naturalHeight),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * escala));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * escala));
  const contexto = canvas.getContext("2d");
  if (!contexto) throw new Error("Não foi possível processar a imagem.");

  contexto.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.7);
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

    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);

      try {
        resolve(processarImagem(img));
      } catch (erro) {
        reject(erro);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      lerFotoComFileReader(arquivo).then(resolve, reject);
    };
    img.src = url;
  });
}

function lerFotoComFileReader(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          resolve(processarImagem(img));
        } catch (erro) {
          reject(erro);
        }
      };
      img.onerror = () =>
        reject(new Error("Não foi possível carregar a imagem selecionada."));
      img.src = String(leitor.result);
    };
    leitor.onerror = () =>
      reject(new Error("Não foi possível ler a imagem selecionada."));
    leitor.readAsDataURL(arquivo);
  });
}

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
    return true;
  } catch (erro) {
    return false;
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

  const conteudo = document.createElement("div");
  conteudo.className = "depoimento_conteudo";
  conteudo.append(texto);

  const legenda = document.createElement("figcaption");
  const nome = document.createElement("strong");
  nome.textContent = dados.nome;
  legenda.append(nome, " · aluno(a)");

  const cabecalho = document.createElement("div");
  cabecalho.className = "depoimento_cabecalho";
  cabecalho.append(legenda, estrelas);

  if (dados.foto) {
    conteudo.classList.add("depoimento_conteudo_com_foto");

    const botaoFoto = document.createElement("button");
    botaoFoto.className = "depoimento_foto_botao";
    botaoFoto.type = "button";
    botaoFoto.setAttribute("aria-label", `Ampliar foto enviada por ${dados.nome}`);

    const foto = document.createElement("img");
    foto.className = "foto-feedback";
    foto.src = dados.foto;
    foto.alt = `Foto enviada por ${dados.nome}`;
    botaoFoto.append(foto);
    conteudo.append(botaoFoto);
  }

  // Organiza o nome e a avaliação acima do texto e da foto.
  card.append(cabecalho, conteudo);
  return card;
}

// Inicializa todos os comportamentos da seção de depoimentos desta página.
function iniciarDepoimentos(pagina) {
  // Busca os elementos da interface necessários para mostrar e cadastrar depoimentos.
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
  )
    return;

  campoFoto.addEventListener("change", () => {
    nomeFoto.textContent =
      campoFoto.files[0]?.name || "Nenhum arquivo escolhido";
  });

  formulario.addEventListener("reset", () => {
    nomeFoto.textContent = "Nenhum arquivo escolhido";
  });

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

  const botaoBaixarFoto = document.createElement("button");
  botaoBaixarFoto.className = "visualizador_foto_baixar";
  botaoBaixarFoto.type = "button";
  botaoBaixarFoto.textContent = "Baixar";

  const botaoFecharFoto = document.createElement("button");
  botaoFecharFoto.className = "visualizador_foto_fechar";
  botaoFecharFoto.type = "button";
  botaoFecharFoto.setAttribute("aria-label", "Fechar visualização da foto");
  botaoFecharFoto.textContent = "×";

  acoesVisualizador.append(botaoBaixarFoto, botaoFecharFoto);
  cabecalhoVisualizador.append(marcaVisualizador, acoesVisualizador);

  const imagemAmpliada = document.createElement("img");
  const mensagemDownload = document.createElement("p");
  mensagemDownload.className = "visualizador_foto_mensagem";
  mensagemDownload.setAttribute("aria-live", "polite");
  mensagemDownload.hidden = true;
  visualizadorFoto.append(cabecalhoVisualizador, imagemAmpliada, mensagemDownload);
  document.body.append(visualizadorFoto);

  botaoBaixarFoto.addEventListener("click", () => {
    mensagemDownload.textContent = "";
    mensagemDownload.hidden = true;

    if (!imagemAmpliada.complete || !imagemAmpliada.naturalWidth) {
      mensagemDownload.textContent = "A imagem ainda não está pronta para baixar.";
      mensagemDownload.hidden = false;
      return;
    }

    const areaVisualizador = visualizadorFoto.getBoundingClientRect();
    const areaImagem = imagemAmpliada.getBoundingClientRect();
    if (!areaImagem.width || !areaImagem.height) {
      mensagemDownload.textContent = "Não foi possível medir a imagem para baixar.";
      mensagemDownload.hidden = false;
      return;
    }

    // Exporta a composição pelo menos na resolução nativa da foto.
    const escala = Math.ceil(
      Math.max(
        2,
        imagemAmpliada.naturalWidth / areaImagem.width,
        imagemAmpliada.naturalHeight / areaImagem.height,
      ),
    );
    const areaTexto = document.createRange();
    areaTexto.selectNodeContents(marcaVisualizador.firstChild);
    const areaTitan = areaTexto.getBoundingClientRect();
    const areaFit = destaqueMarca.getBoundingClientRect();
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(areaVisualizador.width * escala);
    canvas.height = Math.ceil(areaVisualizador.height * escala);

    const contexto = canvas.getContext("2d");
    if (!contexto) {
      mensagemDownload.textContent = "Não foi possível preparar o arquivo.";
      mensagemDownload.hidden = false;
      return;
    }

    // Exporta o painel com fundo, marca e enquadramento iguais aos do visualizador.
    contexto.scale(escala, escala);
    const estiloPainel = getComputedStyle(visualizadorFoto);
    contexto.fillStyle = estiloPainel.backgroundColor;
    contexto.strokeStyle = estiloPainel.borderColor;
    contexto.lineWidth = 1;
    contexto.beginPath();
    contexto.roundRect(
      0.5,
      0.5,
      areaVisualizador.width - 1,
      areaVisualizador.height - 1,
      14,
    );
    contexto.fill();
    contexto.stroke();

    const fonteMarca = getComputedStyle(marcaVisualizador);
    contexto.font = fonteMarca.font;
    contexto.textBaseline = "top";
    contexto.fillStyle = fonteMarca.color;
    contexto.fillText(
      "TITAN",
      areaTitan.left - areaVisualizador.left,
      areaTitan.top - areaVisualizador.top,
    );
    contexto.fillStyle = getComputedStyle(destaqueMarca).color;
    contexto.fillText(
      "FIT",
      areaFit.left - areaVisualizador.left,
      areaFit.top - areaVisualizador.top,
    );

    const xImagem = areaImagem.left - areaVisualizador.left;
    const yImagem = areaImagem.top - areaVisualizador.top;
    contexto.save();
    contexto.beginPath();
    contexto.roundRect(xImagem, yImagem, areaImagem.width, areaImagem.height, 8);
    contexto.clip();
    contexto.drawImage(
      imagemAmpliada,
      xImagem,
      yImagem,
      areaImagem.width,
      areaImagem.height,
    );
    contexto.restore();

    canvas.toBlob((arquivo) => {
      if (!arquivo) {
        mensagemDownload.textContent = "Não foi possível gerar o arquivo.";
        mensagemDownload.hidden = false;
        return;
      }

      const urlArquivo = URL.createObjectURL(arquivo);
      const linkDownload = document.createElement("a");
      linkDownload.href = urlArquivo;
      linkDownload.download = "titan-fit-depoimento.png";
      linkDownload.click();
      window.setTimeout(() => URL.revokeObjectURL(urlArquivo), 1000);
      mensagemDownload.textContent = "Download iniciado.";
      mensagemDownload.hidden = false;
    }, "image/png");
  });

  botaoFecharFoto.addEventListener("click", () => visualizadorFoto.close());
  visualizadorFoto.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") visualizadorFoto.close();
  });
  visualizadorFoto.addEventListener("click", (evento) => {
    if (evento.target === visualizadorFoto) visualizadorFoto.close();
  });

  lista.addEventListener("click", (evento) => {
    if (!(evento.target instanceof Element)) return;

    const botaoFoto = evento.target.closest(".depoimento_foto_botao");
    if (!(botaoFoto instanceof HTMLButtonElement)) return;

    const foto = botaoFoto.querySelector("img");
    if (!foto) return;

    imagemAmpliada.src = foto.src;
    imagemAmpliada.alt = foto.alt;
    mensagemDownload.textContent = "";
    mensagemDownload.hidden = true;
    visualizadorFoto.showModal();
  });

  // Limita a lista a três cards inicialmente e quatro após "Ver mais".
  let limiteExibido = 3;

  // Atualiza a lista exibida. slice().reverse() mostra primeiro os depoimentos mais novos.
  const atualizarPagina = () => {
    const depoimentos = lerDepoimentos().slice().reverse();
    const paginaAtual = depoimentos.slice(0, limiteExibido);

    lista.replaceChildren(
      ...paginaAtual.map((dados) => criarDepoimento(dados, false)),
    );

    botaoVerMais.hidden = limiteExibido >= 4 || depoimentos.length <= 3;
    botaoVoltar.hidden = limiteExibido <= 3;
  };

  // Carrega imediatamente os primeiros três depoimentos ao abrir a página.
  atualizarPagina();

  // Ao clicar em "Ver mais", mostra o quarto card, sem ultrapassar quatro.
  botaoVerMais.addEventListener("click", () => {
    const depoimentos = lerDepoimentos();
    limiteExibido = Math.min(depoimentos.length, 4);
    atualizarPagina();
  });

  // Retorna aos três cards iniciais.
  botaoVoltar.addEventListener("click", () => {
    limiteExibido = 3;
    atualizarPagina();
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
        if (!salvarDepoimentos(salvos)) {
          mensagem.textContent =
            "Não foi possível salvar a remoção no armazenamento do navegador.";
          return;
        }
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
      limiteExibido = 3;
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
    let foto;
    try {
      foto = await lerFoto(formulario.querySelector("#foto").files[0]);
    } catch (erro) {
      mensagem.textContent = "Não foi possível ler a imagem selecionada.";
      return;
    }

    const novo = { nome, nota: Number(notaMarcada.value), opiniao, foto };
    const salvos = lerDepoimentos();
    salvos.push(novo);
    if (!salvarDepoimentos(salvos)) {
      mensagem.textContent =
        "Não foi possível salvar o depoimento. Verifique o espaço disponível no navegador.";
      return;
    }

    // Reinicia a listagem para mostrar o cadastro mais recente no início.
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

// Localiza o conteúdo principal da página antes de iniciar o módulo de depoimentos.
const paginaDepoimentos = document.querySelector(".pagina_academia");

// Só executa a inicialização quando a página contém a estrutura necessária.
if (paginaDepoimentos) {
  iniciarDepoimentos(paginaDepoimentos);
}

