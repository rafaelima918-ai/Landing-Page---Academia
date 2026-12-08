const NUMERO_WHATSAPP = "5585900000000";
const LARGURA_MOBILE = 600;
function montarLinkWhatsApp(mensagem) {
  return `https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent(mensagem)}`;
}

function lerFoto(arquivo) {
  return new Promise((resolve) => {
    if (!arquivo) return resolve(null);
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      // Reduz a foto para caber no localStorage
      const escala = Math.min(1, 600 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = img.width * escala;
      canvas.height = img.height * escala;
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.7));
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}


// Lê a foto original sem redimensionar ou recomprimir.
function lerFoto(arquivo) {
  return new Promise((resolve, reject) => {
    if (!arquivo) {
      resolve(null);
      return;
    }

    const leitor = new FileReader();
    leitor.onload = () => {
      if (typeof leitor.result === "string") {
        resolve(leitor.result);
      } else {
        reject(new Error("Não foi possível ler a imagem selecionada."));
      }
    };
    leitor.onerror = () => {
      reject(leitor.error || new Error("Não foi possível ler a imagem selecionada."));
    };
    leitor.readAsDataURL(arquivo);
  });
}

function iniciarAcademia(pagina) {
  const botaoMenu = pagina.querySelector("#botaoMenu");
  const menu = pagina.querySelector("#menu");
  const cabecalho = pagina.querySelector("#cabecalho");
  const itemModalidades = pagina.querySelector(".item_modalidades");
  const botaoModalidades = pagina.querySelector(".botao_modalidades");
  const listaModalidades = pagina.querySelector(".lista_modalidades");
  const setaModalidades = pagina.querySelector(".seta_modalidades");
  if (
    !botaoMenu ||
    !menu ||
    !cabecalho ||
    !itemModalidades ||
    !botaoModalidades ||
    !listaModalidades ||
    !setaModalidades
  )
    return;
  const eventos = new AbortController();
  const opcoes = { signal: eventos.signal };
  const rolagemAnterior = document.body.style.overflow;
  document.documentElement.classList.add("rolagem_pagina");
  pagina.querySelectorAll(".contato_whatsapp").forEach((link) => {
    link.href = montarLinkWhatsApp(
      link.dataset["mensagem"] || "Olá! Vim pelo site.",
    );
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  });

  // ==== Barra de progresso do scroll === 
  const bar = document.querySelector('.progress');
  const updateProgress = () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    bar.style.transform = `scaleX(${max > 0 ? h.scrollTop / max : 0})`;
  };
  addEventListener('scroll', updateProgress, { passive: true })
  updateProgress();

    

  // ==== Barra de progresso do scroll === 
  const bar = document.querySelector('.progress');
  const updateProgress = () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    bar.style.transform = `scaleX(${max > 0 ? h.scrollTop / max : 0})`;
  };
  addEventListener('scroll', updateProgress, { passive: true })
  updateProgress();

    
  function alternarSubmenu(abrir) {
    listaModalidades?.classList.toggle("modalidades_abertas", abrir);
    setaModalidades?.classList.toggle("seta_modalidades_aberta", abrir);
    botaoModalidades?.setAttribute("aria-expanded", String(abrir));
  }
  function alternarMenu(abrir) {
    menu?.classList.toggle("menu_aberto", abrir);
    botaoMenu?.classList.toggle("botao_menu_aberto", abrir);
    cabecalho?.classList.toggle("cabecalho_menu_aberto", abrir);
    botaoMenu?.setAttribute("aria-expanded", String(abrir));
    botaoMenu?.setAttribute("aria-label", abrir ? "Fechar menu" : "Abrir menu");
    document.body.style.overflow = abrir ? "hidden" : rolagemAnterior;
    if (!abrir) alternarSubmenu(false);
  }
  botaoMenu.addEventListener(
    "click",
    () => alternarMenu(!menu.classList.contains("menu_aberto")),
    opcoes,
  );
  menu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => alternarMenu(false), opcoes);
  });
  botaoModalidades.addEventListener(
    "click",
    () => {
      const usaMouse =
        window.matchMedia("(hover: hover)").matches &&
        window.innerWidth > LARGURA_MOBILE;
      if (!usaMouse)
        alternarSubmenu(
          !listaModalidades.classList.contains("modalidades_abertas"),
        );
    },
    opcoes,
  );
  document.addEventListener(
    "keydown",
    (evento) => {
      if (evento.key === "Escape") {
        alternarMenu(false);
        alternarSubmenu(false);
      }
    },
    opcoes,
  );
  document.addEventListener(
    "click",
    (evento) => {
      if (!(evento.target instanceof Node)) return;
      if (!menu.contains(evento.target) && !botaoMenu.contains(evento.target))
        alternarMenu(false);
      if (!itemModalidades.contains(evento.target)) alternarSubmenu(false);
    },
    opcoes,
  );
  window.addEventListener(
    "resize",
    () => {
      if (window.innerWidth > LARGURA_MOBILE) {
        alternarMenu(false);
        pagina.querySelectorAll(".plano").forEach((plano) => {
          plano.classList.remove("plano_ativo");
        });
      }
    },
    opcoes,
  );

  pagina.querySelectorAll(".plano").forEach((plano) => {
    plano.addEventListener(
      "mouseenter",
      () => {
        const usaMouse =
          window.matchMedia("(hover: hover)").matches &&
          window.innerWidth > LARGURA_MOBILE;
        if (usaMouse) {
          pagina.querySelectorAll(".plano").forEach((outroPlano) => {
            outroPlano.classList.remove("plano_ativo");
          });
        }
      },
      opcoes,
    );

    plano.addEventListener(
      "click",
      (evento) => {
        const usaMouse =
          window.matchMedia("(hover: hover)").matches &&
          window.innerWidth > LARGURA_MOBILE;
        if (usaMouse) return;

        const cliqueDentroDoBotao = evento.target.closest(".botao");
        if (cliqueDentroDoBotao) return;

        pagina.querySelectorAll(".plano").forEach((outroPlano) => {
          if (outroPlano !== plano)
            outroPlano.classList.remove("plano_ativo");
        });
        plano.classList.toggle("plano_ativo");
      },
      opcoes,
    );
  });

  function atualizarCabecalho() {
    cabecalho?.classList.toggle("cabecalho_rolado", window.scrollY > 40);
  }
  window.addEventListener("scroll", atualizarCabecalho, {
    ...opcoes,
    passive: true,
  });
  atualizarCabecalho();
  function revelar(item) {
    item.classList.add("elemento_visivel");
    if (item.classList.contains("plano_destaque"))
      item.classList.add("plano_destaque_visivel");
  }
  let observador;
  const itens = pagina.querySelectorAll(".animacao_entrada");
  if ("IntersectionObserver" in window) {
    observador = new IntersectionObserver(
      (entradas) => {
        entradas.forEach((entrada) => {
          if (entrada.isIntersecting) {
            revelar(entrada.target);
            observador?.unobserve(entrada.target);
          }
        });
      },
      { threshold: 0.15 },
    );
    itens.forEach((item) => observador?.observe(item));
  } else {
    itens.forEach(revelar);
  }
  const ano = pagina.querySelector("#ano");
  if (ano) ano.textContent = String(new Date().getFullYear());
  return () => {
    eventos.abort();
    observador?.disconnect();
    document.body.style.overflow = rolagemAnterior;
    document.documentElement.classList.remove("rolagem_pagina");
  };
}

const pagina = document.querySelector(".pagina_academia");
if (pagina) iniciarAcademia(pagina);

const campoFoto = document.querySelector("#foto");
const nomeFoto = document.querySelector("#nomeFoto");

campoFoto.addEventListener("change", () => {
  nomeFoto.textContent = campoFoto.files[0]?.name || "Nenhum arquivo escolhido";
});

// Volta o texto ao normal depois de enviar a opinião
campoFoto.form.addEventListener("reset", () => {
  nomeFoto.textContent = "Nenhum arquivo escolhido";
});
const campoFoto = document.querySelector("#foto");
const nomeFoto = document.querySelector("#nomeFoto");

campoFoto.addEventListener("change", () => {
  nomeFoto.textContent = campoFoto.files[0]?.name || "Nenhum arquivo escolhido";
});

// Volta o texto ao normal depois de enviar a opinião
campoFoto.form.addEventListener("reset", () => {
  nomeFoto.textContent = "Nenhum arquivo escolhido";
});


