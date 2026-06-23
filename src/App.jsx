import { useState, useMemo, useEffect } from "react";

const fmtBRL = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const hoje = () => new Date().toISOString().slice(0, 10);

// Converte valor digitado no padrão BR ("1.500,50" ou "12,5") para número
const parseBR = (str) => {
  if (typeof str === "number") return str;
  if (!str) return NaN;
  const limpo = String(str).trim().replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number(limpo);
  return isNaN(n) ? NaN : n;
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function truncar(ctx, txt, maxW) {
  if (ctx.measureText(txt).width <= maxW) return txt;
  let t = txt;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
  return t + "…";
}
const STORAGE_KEY = "hortifruti-lotes-v1";

const LOTES_INICIAIS = [
  {
    id: 1,
    produto: "Vagem",
    fornecedor: "CEASA",
    data: "2026-06-20",
    qtdComprada: 10,
    unidade: "caixas",
    custoTotal: 1000,
    vendas: [
      { id: 101, cliente: "João", qtd: 5, valorUnitario: 150, data: "2026-06-21", pago: true },
      { id: 102, cliente: "Thaís", qtd: 2, valorUnitario: 150, data: "2026-06-21", pago: false },
      { id: 103, cliente: "Ivan", qtd: 3, valorUnitario: 150, data: "2026-06-22", pago: false },
    ],
  },
];

export default function App() {
  const [lotes, setLotes] = useState(LOTES_INICIAIS);
  const [carregando, setCarregando] = useState(true);
  const [aba, setAba] = useState("lotes");
  const [diaRelatorio, setDiaRelatorio] = useState(hoje());
  const [modalLimpar, setModalLimpar] = useState(false);
  const [confirmacao, setConfirmacao] = useState(null); // { titulo, mensagem, onConfirm }
  const [loteSelecionado, setLoteSelecionado] = useState(null);
  const [busca, setBusca] = useState("");
  const [salvando, setSalvando] = useState(false);

  const [formCompra, setFormCompra] = useState({ produto: "", fornecedor: "", qtd: "", unidade: "caixas", custoUnit: "", data: hoje() });
  const [formVenda, setFormVenda] = useState({ loteId: "", cliente: "", qtd: "", valorUnit: "", data: hoje(), pago: true });

  // ===== CARREGAR dados salvos (localStorage do aparelho) =====
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setLotes(JSON.parse(raw));
    } catch (e) { /* primeira vez, usa iniciais */ }
    setCarregando(false);
  }, []);

  // ===== SALVAR sempre que mudar =====
  useEffect(() => {
    if (carregando) return;
    setSalvando(true);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(lotes)); } catch (e) {}
    const t = setTimeout(() => setSalvando(false), 400);
    return () => clearTimeout(t);
  }, [lotes, carregando]);

  // ===== BACKUP: baixar / restaurar arquivo de dados =====
  const baixarBackup = () => {
    const blob = new Blob([JSON.stringify(lotes, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `backup_hortifruti_${hoje()}.json`; a.click();
    URL.revokeObjectURL(url);
  };

  const restaurarBackup = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const dados = JSON.parse(reader.result);
        if (!Array.isArray(dados)) throw new Error();
        if (!window.confirm("Isso vai substituir os dados atuais. Continuar?")) return;
        setLotes(dados);
      } catch { alert("Arquivo de backup inválido."); }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const limparTudo = () => {
    if (lotes.length === 0) { alert("Já está vazio."); return; }
    setModalLimpar(true);
  };

  const confirmarLimpar = () => {
    setLotes([]);
    setBusca("");
    setAba("lotes");
    setModalLimpar(false);
  };

  const abrirVenda = (lote) => {
    setLoteSelecionado(lote);
    setFormVenda({ loteId: lote.id, cliente: "", qtd: "", valorUnit: "", data: hoje(), pago: true });
    setAba("nova-venda");
  };

  const adicionarLote = () => {
    const qtd = parseBR(formCompra.qtd);
    const custoUnit = parseBR(formCompra.custoUnit);
    if (!formCompra.produto.trim()) return alert("Informe o produto.");
    if (isNaN(qtd) || qtd <= 0) return alert("Quantidade inválida.");
    if (isNaN(custoUnit) || custoUnit <= 0) return alert("Preço por unidade inválido.");
    const novo = {
      id: Date.now(), produto: formCompra.produto.trim(), fornecedor: formCompra.fornecedor.trim(), data: formCompra.data,
      qtdComprada: qtd, unidade: formCompra.unidade,
      custoTotal: qtd * custoUnit, vendas: [],
    };
    setLotes((ls) => [novo, ...ls]);
    setFormCompra({ produto: "", fornecedor: "", qtd: "", unidade: "caixas", custoUnit: "", data: hoje() });
    setAba("lotes");
  };

  const adicionarVenda = () => {
    if (!formVenda.loteId) return alert("Selecione um lote.");
    if (!formVenda.cliente.trim()) return alert("Informe o cliente.");
    const qtd = parseBR(formVenda.qtd);
    const valorUnit = parseBR(formVenda.valorUnit);
    if (isNaN(qtd) || qtd <= 0) return alert("Quantidade inválida.");
    if (isNaN(valorUnit) || valorUnit <= 0) return alert("Valor inválido.");
    const lote = lotes.find((l) => l.id === formVenda.loteId);
    const vendido = lote.vendas.reduce((s, v) => s + v.qtd, 0);
    const disponivel = lote.qtdComprada - vendido;
    if (qtd > disponivel) return alert(`Só tem ${disponivel} ${lote.unidade} disponíveis!`);
    const nova = {
      id: Date.now(), cliente: formVenda.cliente.trim(), qtd,
      valorUnitario: valorUnit, data: formVenda.data, pago: formVenda.pago,
    };
    setLotes((ls) => ls.map((l) => (l.id === formVenda.loteId ? { ...l, vendas: [...l.vendas, nova] } : l)));
    setFormVenda((f) => ({ ...f, cliente: "", qtd: "", valorUnit: "", data: hoje(), pago: true }));
  };

  const togglePago = (loteId, vendaId) => {
    setLotes((ls) => ls.map((l) => l.id === loteId
      ? { ...l, vendas: l.vendas.map((v) => v.id === vendaId ? { ...v, pago: !v.pago } : v) } : l));
  };

  const deletarVenda = (loteId, vendaId) => {
    const lote = lotes.find((l) => l.id === loteId);
    const venda = lote?.vendas.find((v) => v.id === vendaId);
    const nome = venda ? `${venda.cliente} (${venda.qtd} ${lote.unidade} de ${lote.produto})` : "esta venda";
    setConfirmacao({
      titulo: "Excluir venda?",
      mensagem: `Remover a venda de ${nome}?`,
      onConfirm: () => {
        setLotes((ls) => ls.map((l) => (l.id === loteId ? { ...l, vendas: l.vendas.filter((v) => v.id !== vendaId) } : l)));
        setConfirmacao(null);
      },
    });
  };

  const deletarLote = (id) => {
    const lote = lotes.find((l) => l.id === id);
    const temVendas = lote && lote.vendas.length > 0;
    setConfirmacao({
      titulo: "Excluir compra?",
      mensagem: temVendas
        ? `Esta compra (${lote.produto}) tem ${lote.vendas.length} venda(s) registrada(s). Apagar a compra remove também essas vendas.`
        : `Remover a compra de ${lote ? lote.produto : "este lote"}?`,
      onConfirm: () => {
        setLotes((ls) => ls.filter((l) => l.id !== id));
        setConfirmacao(null);
      },
    });
  };

  const metricas = useMemo(() => {
    let inv = 0, receb = 0, fiado = 0;
    lotes.forEach((l) => {
      inv += l.custoTotal;
      l.vendas.forEach((v) => {
        const tot = v.qtd * v.valorUnitario;
        receb += tot;
        if (!v.pago) fiado += tot;
      });
    });
    return { totalInvestido: inv, totalRecebido: receb, fiado, lucro: receb - inv };
  }, [lotes]);

  const lotesComCalc = useMemo(() =>
    lotes.map((l) => {
      const vendido = l.vendas.reduce((s, v) => s + v.qtd, 0);
      const recebido = l.vendas.reduce((s, v) => s + v.qtd * v.valorUnitario, 0);
      const custoUnit = l.custoTotal / l.qtdComprada;
      return { ...l, vendido, recebido, custoUnit, disponivel: l.qtdComprada - vendido, lucro: recebido - vendido * custoUnit };
    }), [lotes]);

  // ===== BUSCA / FILTRO =====
  const lotesFiltrados = useMemo(() => {
    if (!busca.trim()) return lotesComCalc;
    const q = busca.toLowerCase();
    return lotesComCalc
      .map((l) => {
        const produtoMatch = l.produto.toLowerCase().includes(q);
        const vendasMatch = l.vendas.filter((v) => v.cliente.toLowerCase().includes(q));
        if (produtoMatch) return l;
        if (vendasMatch.length) return { ...l, vendas: vendasMatch, _filtradoPorCliente: true };
        return null;
      })
      .filter(Boolean);
  }, [lotesComCalc, busca]);

  // Clientes devedores (fiado)
  const devedores = useMemo(() => {
    const map = {};
    lotes.forEach((l) => l.vendas.forEach((v) => {
      if (!v.pago) {
        const t = v.qtd * v.valorUnitario;
        map[v.cliente] = (map[v.cliente] || 0) + t;
      }
    }));
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [lotes]);

  const exportarExcel = () => {
    const sep = ";";
    const L = [];
    L.push(["RELATÓRIO HORTIFRÚTI"].join(sep));
    L.push(["Gerado em", new Date().toLocaleString("pt-BR")].join(sep));
    L.push("");
    L.push(["RESUMO"].join(sep));
    L.push(["Total investido", metricas.totalInvestido.toFixed(2).replace(".", ",")].join(sep));
    L.push(["Total recebido", metricas.totalRecebido.toFixed(2).replace(".", ",")].join(sep));
    L.push(["A receber (fiado)", metricas.fiado.toFixed(2).replace(".", ",")].join(sep));
    L.push(["Lucro", metricas.lucro.toFixed(2).replace(".", ",")].join(sep));
    L.push("");
    L.push(["Produto", "Data", "Cliente", "Qtd", "Unidade", "Custo un.", "Venda un.", "Total", "Lucro", "Status"].join(sep));
    lotesComCalc.forEach((l) => {
      if (!l.vendas.length) L.push([l.produto, l.data, "(sem vendas)", "", l.unidade, l.custoUnit.toFixed(2).replace(".", ","), "", "", "", ""].join(sep));
      l.vendas.forEach((v) => {
        const lucroV = (v.valorUnitario - l.custoUnit) * v.qtd;
        L.push([l.produto, l.data, v.cliente, v.qtd, l.unidade,
          l.custoUnit.toFixed(2).replace(".", ","), v.valorUnitario.toFixed(2).replace(".", ","),
          (v.qtd * v.valorUnitario).toFixed(2).replace(".", ","), lucroV.toFixed(2).replace(".", ","),
          v.pago ? "Pago" : "Fiado"].join(sep));
      });
    });
    const csv = "\uFEFF" + L.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `hortifruti_${hoje()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  // ===== RELATÓRIO DIÁRIO =====
  const dadosDoDia = (dia) => {
    const comprasDia = lotes.filter((l) => l.data === dia);
    const vendasDia = [];
    lotes.forEach((l) => {
      l.vendas.forEach((v) => {
        if (v.data === dia) {
          const custoUnit = l.custoTotal / l.qtdComprada;
          vendasDia.push({
            ...v, produto: l.produto, unidade: l.unidade,
            total: v.qtd * v.valorUnitario,
            lucro: (v.valorUnitario - custoUnit) * v.qtd,
          });
        }
      });
    });
    const totalComprado = comprasDia.reduce((s, l) => s + l.custoTotal, 0);
    const totalVendido = vendasDia.reduce((s, v) => s + v.total, 0);
    const totalRecebido = vendasDia.filter((v) => v.pago).reduce((s, v) => s + v.total, 0);
    const totalFiado = vendasDia.filter((v) => !v.pago).reduce((s, v) => s + v.total, 0);
    const lucroDia = vendasDia.reduce((s, v) => s + v.lucro, 0);
    return { comprasDia, vendasDia, totalComprado, totalVendido, totalRecebido, totalFiado, lucroDia };
  };

  const textoRelatorio = (dia) => {
    const d = dadosDoDia(dia);
    const dataBR = dia.split("-").reverse().join("/");
    let t = `🥬 *RELATÓRIO DO DIA ${dataBR}*\n\n`;

    if (d.comprasDia.length) {
      t += `📦 *COMPRAS*\n`;
      d.comprasDia.forEach((l) => {
        t += `• ${l.qtdComprada} ${l.unidade} de ${l.produto}`;
        if (l.fornecedor) t += ` (${l.fornecedor})`;
        t += ` — ${fmtBRL(l.custoTotal)}\n`;
      });
      t += `\n`;
    }

    if (d.vendasDia.length) {
      t += `💰 *VENDAS*\n`;
      d.vendasDia.forEach((v) => {
        t += `• ${v.cliente}: ${v.qtd} ${v.unidade} de ${v.produto} — ${fmtBRL(v.total)} ${v.pago ? "✅" : "🧾 fiado"}\n`;
      });
      t += `\n`;
    }

    if (!d.comprasDia.length && !d.vendasDia.length) {
      t += `Nenhuma movimentação neste dia.\n\n`;
    }

    t += `————————————\n`;
    t += `📥 Comprado: ${fmtBRL(d.totalComprado)}\n`;
    t += `📤 Vendido: ${fmtBRL(d.totalVendido)}\n`;
    t += `✅ Recebido: ${fmtBRL(d.totalRecebido)}\n`;
    if (d.totalFiado > 0) t += `🧾 Fiado: ${fmtBRL(d.totalFiado)}\n`;
    t += `📈 *Lucro do dia: ${fmtBRL(d.lucroDia)}*`;
    return t;
  };

  const copiarRelatorio = async (dia) => {
    const txt = textoRelatorio(dia);
    try {
      await navigator.clipboard.writeText(txt);
      alert("Relatório copiado! É só colar no WhatsApp.");
    } catch {
      // fallback
      window.prompt("Copie o relatório abaixo:", txt);
    }
  };

  const gerarImagem = (dia) => {
    const d = dadosDoDia(dia);
    const dataBR = dia.split("-").reverse().join("/");
    const W = 720;
    const pad = 48;
    const linhas = [];
    linhas.push({ t: `Relatório do dia ${dataBR}`, tipo: "titulo" });
    linhas.push({ t: "", tipo: "esp" });

    if (d.comprasDia.length) {
      linhas.push({ t: "📦 COMPRAS", tipo: "secao" });
      d.comprasDia.forEach((l) => linhas.push({
        t: `${l.qtdComprada} ${l.unidade} de ${l.produto}${l.fornecedor ? ` (${l.fornecedor})` : ""}`,
        v: fmtBRL(l.custoTotal), tipo: "item", cor: "#f59e0b",
      }));
      linhas.push({ t: "", tipo: "esp" });
    }
    if (d.vendasDia.length) {
      linhas.push({ t: "💰 VENDAS", tipo: "secao" });
      d.vendasDia.forEach((v) => linhas.push({
        t: `${v.cliente} — ${v.qtd} ${v.unidade} de ${v.produto}${v.pago ? "" : " (fiado)"}`,
        v: fmtBRL(v.total), tipo: "item", cor: v.pago ? "#22c55e" : "#fb923c",
      }));
      linhas.push({ t: "", tipo: "esp" });
    }
    if (!d.comprasDia.length && !d.vendasDia.length) {
      linhas.push({ t: "Nenhuma movimentação neste dia.", tipo: "item" });
      linhas.push({ t: "", tipo: "esp" });
    }
    linhas.push({ t: "divisor", tipo: "divisor" });
    linhas.push({ t: "Comprado", v: fmtBRL(d.totalComprado), tipo: "resumo", cor: "#f59e0b" });
    linhas.push({ t: "Vendido", v: fmtBRL(d.totalVendido), tipo: "resumo", cor: "#e2e8f0" });
    linhas.push({ t: "Recebido", v: fmtBRL(d.totalRecebido), tipo: "resumo", cor: "#22c55e" });
    if (d.totalFiado > 0) linhas.push({ t: "Fiado", v: fmtBRL(d.totalFiado), tipo: "resumo", cor: "#fb923c" });
    linhas.push({ t: "Lucro do dia", v: fmtBRL(d.lucroDia), tipo: "lucro", cor: "#38bdf8" });

    const lh = 44;
    const H = pad * 2 + 70 + linhas.length * lh;
    const canvas = document.createElement("canvas");
    const scale = 2;
    canvas.width = W * scale; canvas.height = H * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    ctx.fillStyle = "#0a0d14"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#111827"; roundRect(ctx, 16, 16, W - 32, H - 32, 24); ctx.fill();

    let y = pad + 40;
    linhas.forEach((ln) => {
      const x = pad + 8;
      if (ln.tipo === "titulo") {
        ctx.fillStyle = "#f8fafc"; ctx.font = "bold 30px sans-serif";
        ctx.textAlign = "left"; ctx.fillText("🥬 " + ln.t, x, y);
      } else if (ln.tipo === "secao") {
        ctx.fillStyle = "#94a3b8"; ctx.font = "bold 19px sans-serif";
        ctx.fillText(ln.t, x, y);
      } else if (ln.tipo === "item") {
        ctx.fillStyle = "#cbd5e1"; ctx.font = "18px sans-serif"; ctx.textAlign = "left";
        ctx.fillText(truncar(ctx, ln.t, W - pad * 2 - 130), x + 8, y);
        if (ln.v) { ctx.fillStyle = ln.cor; ctx.textAlign = "right"; ctx.font = "bold 18px sans-serif"; ctx.fillText(ln.v, W - pad - 8, y); }
      } else if (ln.tipo === "resumo") {
        ctx.fillStyle = "#64748b"; ctx.font = "18px sans-serif"; ctx.textAlign = "left"; ctx.fillText(ln.t, x + 8, y);
        ctx.fillStyle = ln.cor; ctx.font = "bold 19px sans-serif"; ctx.textAlign = "right"; ctx.fillText(ln.v, W - pad - 8, y);
      } else if (ln.tipo === "lucro") {
        ctx.fillStyle = "#38bdf8"; ctx.font = "bold 22px sans-serif"; ctx.textAlign = "left"; ctx.fillText(ln.t, x + 8, y);
        ctx.textAlign = "right"; ctx.fillText(ln.v, W - pad - 8, y);
      } else if (ln.tipo === "divisor") {
        ctx.strokeStyle = "#1e2130"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad, y - 14); ctx.lineTo(W - pad, y - 14); ctx.stroke();
      }
      y += lh;
    });

    canvas.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `relatorio_${dia}.png`; a.click();
      URL.revokeObjectURL(url);
    });
  };

  const s = styles;

  if (carregando) return <div style={s.root}><div style={{ textAlign: "center", padding: 60, color: "#475569" }}>Carregando...</div></div>;

  return (
    <div style={s.root}>
      <div style={s.container}>
        {modalLimpar && (
          <div style={s.modalOverlay} onClick={() => setModalLimpar(false)}>
            <div style={s.modalBox} onClick={(e) => e.stopPropagation()}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>⚠️</div>
              <h2 style={{ fontSize: 18, fontWeight: 800, color: "#f8fafc", margin: "0 0 8px" }}>Limpar tudo?</h2>
              <p style={{ fontSize: 14, color: "#94a3b8", lineHeight: 1.5, margin: "0 0 6px" }}>
                Isso vai apagar <strong>todos os lotes e vendas</strong>. Não tem como desfazer.
              </p>
              <p style={{ fontSize: 13, color: "#fb923c", margin: "0 0 20px" }}>
                Dica: feche aqui e faça o 💾 Backup antes, por segurança.
              </p>
              <div style={{ display: "flex", gap: 10 }}>
                <button onClick={() => setModalLimpar(false)} style={s.modalCancel}>Cancelar</button>
                <button onClick={confirmarLimpar} style={s.modalConfirm}>Sim, apagar tudo</button>
              </div>
            </div>
          </div>
        )}
        {confirmacao && (
          <div style={s.modalOverlay} onClick={() => setConfirmacao(null)}>
            <div style={s.modalBox} onClick={(e) => e.stopPropagation()}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>🗑️</div>
              <h2 style={{ fontSize: 18, fontWeight: 800, color: "#f8fafc", margin: "0 0 8px" }}>{confirmacao.titulo}</h2>
              <p style={{ fontSize: 14, color: "#94a3b8", lineHeight: 1.5, margin: "0 0 20px" }}>{confirmacao.mensagem}</p>
              <div style={{ display: "flex", gap: 10 }}>
                <button onClick={() => setConfirmacao(null)} style={s.modalCancel}>Cancelar</button>
                <button onClick={confirmacao.onConfirm} style={s.modalConfirm}>Excluir</button>
              </div>
            </div>
          </div>
        )}
        <div style={s.header}>
          <div style={s.headerTop}>
            <div>
              <h1 style={s.title}>🥬 Controle de Hortifrúti</h1>
              <p style={s.subtitle}>
                Compras · Estoque · Fiado
                <span style={{ color: salvando ? "#f59e0b" : "#22c55e", marginLeft: 8, fontSize: 11 }}>
                  {salvando ? "● salvando" : "● salvo"}
                </span>
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button onClick={exportarExcel} style={s.btnExport}>⬇ Excel</button>
              <button onClick={baixarBackup} style={s.btnBackup}>💾 Backup</button>
              <label style={s.btnRestore}>
                ↺ Restaurar
                <input type="file" accept="application/json,.json" onChange={restaurarBackup} style={{ display: "none" }} />
              </label>
              <button onClick={limparTudo} style={s.btnLimpar}>🗑️ Limpar tudo</button>
            </div>
          </div>

          <div style={s.metricsRow}>
            <Pill label="Investido" valor={metricas.totalInvestido} cor="#f59e0b" />
            <Pill label="Recebido" valor={metricas.totalRecebido} cor="#22c55e" />
            <Pill label="A receber" valor={metricas.fiado} cor="#fb923c" />
            <Pill label="Lucro" valor={metricas.lucro} cor={metricas.lucro >= 0 ? "#38bdf8" : "#ef4444"} />
          </div>

          {devedores.length > 0 && (
            <div style={s.fiadoBox}>
              <span style={s.fiadoTitle}>🧾 Fiado em aberto:</span>
              {devedores.map(([nome, val]) => (
                <span key={nome} style={s.fiadoChip}>{nome}: <strong>{fmtBRL(val)}</strong></span>
              ))}
            </div>
          )}
        </div>

        <div style={s.tabs}>
          {[["lotes", "📦 Lotes"], ["nova-compra", "＋ Compra"], ["nova-venda", "＋ Venda"], ["relatorio", "📋 Relatório"]].map(([id, label]) => (
            <button key={id} onClick={() => { setAba(id); if (id === "nova-venda") setLoteSelecionado(null); }}
              style={{ ...s.tab, ...(aba === id ? s.tabActive : {}) }}>{label}</button>
          ))}
        </div>

        {aba === "nova-compra" && (
          <div style={s.card}>
            <h2 style={s.cardTitle}>Registrar compra</h2>
            <div style={s.grid2}>
              <input placeholder="Produto (ex: Vagem)" value={formCompra.produto}
                onChange={(e) => setFormCompra((f) => ({ ...f, produto: e.target.value }))} style={s.input} />
              <input placeholder="Fornecedor (de quem comprou)" value={formCompra.fornecedor}
                onChange={(e) => setFormCompra((f) => ({ ...f, fornecedor: e.target.value }))} style={s.input} />
              <input placeholder="Qtd comprada" type="text" inputMode="decimal" value={formCompra.qtd}
                onChange={(e) => setFormCompra((f) => ({ ...f, qtd: e.target.value }))} style={s.input} />
              <select value={formCompra.unidade} onChange={(e) => setFormCompra((f) => ({ ...f, unidade: e.target.value }))} style={s.input}>
                {["caixas", "kg", "sacas", "unidades", "fardos"].map((u) => <option key={u}>{u}</option>)}
              </select>
              <input placeholder="Preço por unidade (R$)" type="text" inputMode="decimal" value={formCompra.custoUnit}
                onChange={(e) => setFormCompra((f) => ({ ...f, custoUnit: e.target.value }))} style={s.input} />
              <input type="date" value={formCompra.data}
                onChange={(e) => setFormCompra((f) => ({ ...f, data: e.target.value }))} style={s.input} />
            </div>
            {!isNaN(parseBR(formCompra.qtd)) && parseBR(formCompra.qtd) > 0 && !isNaN(parseBR(formCompra.custoUnit)) && parseBR(formCompra.custoUnit) > 0 && (
              <div style={s.calcBox}>
                {parseBR(formCompra.qtd)} {formCompra.unidade} × {fmtBRL(parseBR(formCompra.custoUnit))} = <strong style={{ color: "#f59e0b" }}>{fmtBRL(parseBR(formCompra.qtd) * parseBR(formCompra.custoUnit))}</strong>
              </div>
            )}
            <button onClick={adicionarLote} style={s.btnPrimary}>Registrar compra</button>
          </div>
        )}

        {aba === "nova-venda" && (
          <div style={s.card}>
            <h2 style={s.cardTitle}>Registrar venda</h2>
            <div style={s.grid2}>
              <select value={formVenda.loteId}
                onChange={(e) => { const id = Number(e.target.value); setFormVenda((f) => ({ ...f, loteId: id })); setLoteSelecionado(lotes.find((l) => l.id === id) || null); }}
                style={s.input}>
                <option value="">Selecionar lote...</option>
                {lotesComCalc.map((l) => (
                  <option key={l.id} value={l.id} disabled={l.disponivel === 0}>{l.produto} — {l.disponivel}/{l.qtdComprada} {l.unidade}</option>
                ))}
              </select>
              <input placeholder="Cliente" value={formVenda.cliente}
                onChange={(e) => setFormVenda((f) => ({ ...f, cliente: e.target.value }))} style={s.input} />
              <input placeholder="Qtd" type="text" inputMode="decimal" value={formVenda.qtd}
                onChange={(e) => setFormVenda((f) => ({ ...f, qtd: e.target.value }))} style={s.input} />
              <input placeholder="Valor por unidade (R$)" type="text" inputMode="decimal" value={formVenda.valorUnit}
                onChange={(e) => setFormVenda((f) => ({ ...f, valorUnit: e.target.value }))} style={s.input} />
              <input type="date" value={formVenda.data}
                onChange={(e) => setFormVenda((f) => ({ ...f, data: e.target.value }))} style={s.input} />
            </div>
            <div style={s.pagoToggle}>
              <button onClick={() => setFormVenda((f) => ({ ...f, pago: true }))}
                style={{ ...s.pagoBtn, ...(formVenda.pago ? s.pagoBtnAtivo : {}) }}>✓ Pago</button>
              <button onClick={() => setFormVenda((f) => ({ ...f, pago: false }))}
                style={{ ...s.pagoBtn, ...(!formVenda.pago ? s.fiadoBtnAtivo : {}) }}>🧾 Fiado</button>
            </div>
            {!isNaN(parseBR(formVenda.qtd)) && parseBR(formVenda.qtd) > 0 && !isNaN(parseBR(formVenda.valorUnit)) && parseBR(formVenda.valorUnit) > 0 && loteSelecionado && (
              <div style={s.calcBox}>
                {parseBR(formVenda.qtd)} × {fmtBRL(parseBR(formVenda.valorUnit))} = <strong>{fmtBRL(parseBR(formVenda.qtd) * parseBR(formVenda.valorUnit))}</strong>
                {" · "}Lucro: <strong style={{ color: "#22c55e" }}>{fmtBRL((parseBR(formVenda.valorUnit) - loteSelecionado.custoTotal / loteSelecionado.qtdComprada) * parseBR(formVenda.qtd))}</strong>
              </div>
            )}
            <button onClick={adicionarVenda} style={s.btnGreen}>Registrar venda</button>
          </div>
        )}

        {aba === "relatorio" && (() => {
          const prev = textoRelatorio(diaRelatorio);
          return (
            <div style={s.card}>
              <h2 style={s.cardTitle}>Relatório diário</h2>
              <input type="date" value={diaRelatorio}
                onChange={(e) => setDiaRelatorio(e.target.value)} style={{ ...s.input, marginBottom: 14 }} />

              <pre style={s.relPreview}>{prev}</pre>

              <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
                <button onClick={() => copiarRelatorio(diaRelatorio)} style={s.btnGreen2}>📋 Copiar texto (WhatsApp)</button>
                <button onClick={() => gerarImagem(diaRelatorio)} style={s.btnBlue2}>🖼️ Baixar imagem</button>
              </div>
              <div style={s.hint2}>
                "Copiar texto" coloca o relatório na memória — é só abrir o WhatsApp e colar.
                "Baixar imagem" salva um print pronto pra compartilhar.
              </div>
            </div>
          );
        })()}

        {aba === "lotes" && (
          <>
            <input placeholder="🔍 Buscar por produto ou cliente..." value={busca}
              onChange={(e) => setBusca(e.target.value)} style={{ ...s.input, marginBottom: 16 }} />
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {lotesFiltrados.length === 0 && (
                <div style={s.empty}>{busca ? "Nada encontrado para essa busca." : <>Nenhum lote. Clique em <strong>＋ Compra</strong>.</>}</div>
              )}
              {lotesFiltrados.map((l) => (
                <div key={l.id} style={s.loteCard}>
                  <div style={s.loteHeader}>
                    <div>
                      <span style={s.loteTitulo}>🥦 {l.produto}</span>
                      <span style={s.loteData}>{l.data}{l.fornecedor ? ` · de ${l.fornecedor}` : ""}</span>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <StatusBadge disponivel={l.disponivel} total={l.qtdComprada} unidade={l.unidade} />
                      <button onClick={() => abrirVenda(l)} style={s.btnSmallGreen} disabled={l.disponivel === 0}>+ Venda</button>
                      <button onClick={() => deletarLote(l.id)} style={s.btnSmallRed}>✕</button>
                    </div>
                  </div>

                  <div style={s.loteMetrics}>
                    <MetricItem label="Comprado" val={`${l.qtdComprada} ${l.unidade}`} />
                    <MetricItem label="Custo un." val={fmtBRL(l.custoUnit)} />
                    <MetricItem label="Custo total" val={fmtBRL(l.custoTotal)} cor="#f59e0b" />
                    <MetricItem label="Recebido" val={fmtBRL(l.recebido)} cor="#22c55e" />
                    <MetricItem label="Lucro" val={fmtBRL(l.lucro)} cor={l.lucro >= 0 ? "#38bdf8" : "#ef4444"} />
                  </div>

                  {l.vendas.length > 0 ? (
                    <div style={{ marginTop: 14 }}>
                      {l.vendas.map((v) => {
                        const lucroVenda = (v.valorUnitario - l.custoUnit) * v.qtd;
                        return (
                          <div key={v.id} style={s.vendaRow}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontWeight: 700, fontSize: 14 }}>{v.cliente}</div>
                              <div style={{ fontSize: 11, color: "#475569" }}>{v.qtd} {l.unidade} × {fmtBRL(v.valorUnitario)} · {v.data}</div>
                            </div>
                            <div style={{ textAlign: "right", marginRight: 8 }}>
                              <div style={{ fontWeight: 700, fontSize: 14, color: "#22c55e" }}>{fmtBRL(v.qtd * v.valorUnitario)}</div>
                              <div style={{ fontSize: 11, color: lucroVenda >= 0 ? "#38bdf8" : "#ef4444" }}>lucro {fmtBRL(lucroVenda)}</div>
                            </div>
                            <button onClick={() => togglePago(l.id, v.id)}
                              style={v.pago ? s.tagPago : s.tagFiado}>{v.pago ? "✓ Pago" : "🧾 Fiado"}</button>
                            <button onClick={() => deletarVenda(l.id, v.id)} style={s.btnTinyRed}>✕</button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div style={s.noVendas}>Nenhuma venda registrada.</div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Pill({ label, valor, cor }) {
  return (
    <div>
      <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: 0.8, fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 17, fontWeight: 800, color: cor }}>{valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</div>
    </div>
  );
}
function MetricItem({ label, val, cor }) {
  return (
    <div>
      <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</div>
      <div style={{ fontSize: 13, fontWeight: 700, color: cor || "#e2e8f0", marginTop: 2 }}>{val}</div>
    </div>
  );
}
function StatusBadge({ disponivel, total, unidade }) {
  const pct = disponivel / total;
  const cor = pct === 0 ? "#ef4444" : pct < 0.3 ? "#f59e0b" : "#22c55e";
  return (
    <span style={{ fontSize: 11, fontWeight: 700, color: cor, background: cor + "22", padding: "3px 9px", borderRadius: 20 }}>
      {disponivel === 0 ? "Esgotado" : `${disponivel}/${total} ${unidade}`}
    </span>
  );
}

const styles = {
  root: { fontFamily: "'Inter', sans-serif", background: "#0a0d14", minHeight: "100vh", color: "#e2e8f0", padding: "16px 12px" },
  container: { maxWidth: 800, margin: "0 auto" },
  header: { marginBottom: 20 },
  headerTop: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 14 },
  title: { fontSize: 21, fontWeight: 800, color: "#f8fafc", margin: 0 },
  subtitle: { color: "#475569", fontSize: 12, margin: "4px 0 0" },
  metricsRow: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 16, background: "#111827", border: "1px solid #1e2130", borderRadius: 12, padding: "14px 18px" },
  fiadoBox: { display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginTop: 12, background: "#1c1410", border: "1px solid #422006", borderRadius: 10, padding: "10px 14px" },
  fiadoTitle: { fontSize: 12, fontWeight: 700, color: "#fb923c" },
  fiadoChip: { fontSize: 12, color: "#fed7aa", background: "#422006", padding: "3px 10px", borderRadius: 20 },
  btnExport: { padding: "9px 16px", borderRadius: 8, border: "1px solid #15803d", background: "#15803d22", color: "#22c55e", fontWeight: 700, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" },
  btnBackup: { padding: "9px 14px", borderRadius: 8, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", fontWeight: 700, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" },
  btnRestore: { padding: "9px 14px", borderRadius: 8, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", fontWeight: 700, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap", display: "inline-block" },
  btnLimpar: { padding: "9px 14px", borderRadius: 8, border: "1px solid #7f1d1d", background: "#7f1d1d22", color: "#f87171", fontWeight: 700, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" },
  modalOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 1000 },
  modalBox: { background: "#111827", border: "1px solid #1e2130", borderRadius: 16, padding: 28, maxWidth: 360, width: "100%", textAlign: "center" },
  modalCancel: { flex: 1, padding: 12, borderRadius: 8, border: "1px solid #334155", background: "#1e293b", color: "#e2e8f0", fontWeight: 700, fontSize: 14, cursor: "pointer" },
  modalConfirm: { flex: 1, padding: 12, borderRadius: 8, border: "none", background: "#dc2626", color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" },
  tabs: { display: "flex", gap: 8, marginBottom: 18 },
  tab: { flex: 1, padding: "10px 8px", borderRadius: 8, border: "1px solid #1e2130", background: "transparent", color: "#64748b", cursor: "pointer", fontSize: 13, fontWeight: 600 },
  tabActive: { background: "#1e293b", color: "#f1f5f9", borderColor: "#334155" },
  card: { background: "#111827", border: "1px solid #1e2130", borderRadius: 14, padding: 18 },
  cardTitle: { fontSize: 15, fontWeight: 700, color: "#94a3b8", margin: "0 0 14px" },
  relPreview: { background: "#0a0d14", border: "1px solid #1e2130", borderRadius: 10, padding: 16, color: "#cbd5e1", fontSize: 13, lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-word", fontFamily: "'Inter', sans-serif", margin: 0 },
  btnGreen2: { flex: 1, minWidth: 180, padding: 12, borderRadius: 8, border: "none", background: "#16a34a", color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" },
  btnBlue2: { flex: 1, minWidth: 140, padding: 12, borderRadius: 8, border: "none", background: "#2563eb", color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" },
  hint2: { fontSize: 12, color: "#475569", marginTop: 12, lineHeight: 1.5 },
  grid2: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 12 },
  input: { background: "#0a0d14", border: "1px solid #1e2130", borderRadius: 8, padding: "11px 12px", color: "#e2e8f0", fontSize: 14, outline: "none", width: "100%", boxSizing: "border-box" },
  hint: { fontSize: 12, color: "#64748b", marginBottom: 12 },
  calcBox: { fontSize: 15, color: "#cbd5e1", marginBottom: 14, background: "#0a0d14", border: "1px solid #1e2130", borderRadius: 8, padding: "12px 14px" },
  pagoToggle: { display: "flex", gap: 8, marginBottom: 12 },
  pagoBtn: { flex: 1, padding: "9px", borderRadius: 8, border: "1px solid #1e2130", background: "transparent", color: "#64748b", cursor: "pointer", fontWeight: 700, fontSize: 13 },
  pagoBtnAtivo: { background: "#15803d", color: "#fff", borderColor: "#15803d" },
  fiadoBtnAtivo: { background: "#c2410c", color: "#fff", borderColor: "#c2410c" },
  btnPrimary: { width: "100%", padding: 13, borderRadius: 8, border: "none", background: "#2563eb", color: "#fff", fontWeight: 700, fontSize: 15, cursor: "pointer" },
  btnGreen: { width: "100%", padding: 13, borderRadius: 8, border: "none", background: "#16a34a", color: "#fff", fontWeight: 700, fontSize: 15, cursor: "pointer" },
  btnSmallGreen: { padding: "6px 11px", fontSize: 12, fontWeight: 700, borderRadius: 6, border: "none", background: "#16a34a", color: "#fff", cursor: "pointer" },
  btnSmallRed: { padding: "6px 9px", fontSize: 12, borderRadius: 6, border: "none", background: "#450a0a", color: "#ef4444", cursor: "pointer" },
  btnTinyRed: { padding: "7px 10px", fontSize: 14, borderRadius: 6, border: "1px solid #450a0a", background: "#450a0a", color: "#f87171", cursor: "pointer", marginLeft: 4 },
  loteCard: { background: "#111827", border: "1px solid #1e2130", borderRadius: 14, padding: 16 },
  loteHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  loteTitulo: { fontSize: 16, fontWeight: 800, color: "#f1f5f9", marginRight: 10 },
  loteData: { fontSize: 12, color: "#475569" },
  loteMetrics: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(80px, 1fr))", gap: 14, padding: "12px 0", borderTop: "1px solid #1e2130", borderBottom: "1px solid #1e2130" },
  vendaRow: { display: "flex", alignItems: "center", gap: 8, padding: "10px 4px", borderBottom: "1px solid #0f1117" },
  tagPago: { fontSize: 11, fontWeight: 700, color: "#22c55e", background: "#15803d22", border: "1px solid #15803d44", padding: "4px 8px", borderRadius: 6, cursor: "pointer", whiteSpace: "nowrap" },
  tagFiado: { fontSize: 11, fontWeight: 700, color: "#fb923c", background: "#c2410c22", border: "1px solid #c2410c44", padding: "4px 8px", borderRadius: 6, cursor: "pointer", whiteSpace: "nowrap" },
  empty: { textAlign: "center", padding: 40, color: "#475569", background: "#111827", borderRadius: 14, border: "1px solid #1e2130" },
  noVendas: { fontSize: 12, color: "#475569", marginTop: 12, fontStyle: "italic" },
};
