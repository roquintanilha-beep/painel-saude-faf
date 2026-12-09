import json
import os
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import quote
import requests

# ================= CONFIGURAÇÃO =================
ANO = int(os.getenv("FNS_ANO", "2026"))
UF = os.getenv("FNS_UF", "RJ")
MUNICIPIO_IBGE = os.getenv("FNS_MUNICIPIO_IBGE", "330170")  # Use "" para o estado inteiro
ARQUIVO_SAIDA = os.getenv("FNS_SAIDA", "public/data/repasses_faf.json")
DELAY_SEGUNDOS = 0.2
# ================================================

BASE_URL = "https://consultafns.saude.gov.br/recursos/proposta"
FUSO_BR = timezone(timedelta(hours=-3))

session = requests.Session()
session.headers.update({
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    "Accept": "application/json, text/plain, */*",
    "Referer": "https://consultafns.saude.gov.br/"
})


def get_json(url, params=None, tentativas=3):
    for tentativa in range(1, tentativas + 1):
        try:
            resp = session.get(url, params=params, timeout=30)
            resp.raise_for_status()
            return resp.json()
        except Exception:
            if tentativa == tentativas:
                raise
            time.sleep(1.5 * tentativa)


def ms_para_data(ms):
    if not ms:
        return None
    return datetime.fromtimestamp(ms / 1000, tz=FUSO_BR).strftime("%Y-%m-%d")


def carregar_cache(caminho):
    if not os.path.exists(caminho):
        return {}
    with open(caminho, "r", encoding="utf-8") as f:
        dados = json.load(f)
    return {item["proposta"]: item for item in dados.get("propostas", [])}


def listar_grupos(ano, uf, ibge):
    grupos = []
    page = 1
    while True:
        params = {
            "ano": ano,
            "coEsfera": "",
            "coMunicipioIbge": ibge,
            "count": 100,
            "page": page,
            "sgUf": uf
        }
        res = get_json(f"{BASE_URL}/consultar", params=params).get("resultado", {})
        itens = res.get("itensPagina", [])
        grupos.extend(itens)

        if page >= res.get("totalPaginas", 1) or not itens:
            break
        page += 1
        time.sleep(DELAY_SEGUNDOS)
    return grupos


def listar_propostas_do_grupo(ano, uf, ibge, tp_proposta, tp_recurso):
    propostas = []
    page = 1
    tp_prop_enc = quote(tp_proposta, safe="")
    tp_rec_enc = quote(tp_recurso, safe="")

    while True:
        params = {
            "ano": ano,
            "coEsfera": "",
            "coMunicipioIbge": ibge,
            "count": 100,
            "page": page,
            "sgUf": uf,
            "tpProposta": tp_prop_enc,
            "tpRecurso": tp_rec_enc
        }
        res = get_json(f"{BASE_URL}/consultar", params=params).get("resultado", {})
        itens = res.get("itensPagina", [])

        if page == 1 and not itens:
            params["tpProposta"] = tp_proposta
            params["tpRecurso"] = tp_recurso
            res = get_json(f"{BASE_URL}/consultar", params=params).get("resultado", {})
            itens = res.get("itensPagina", [])

        propostas.extend(itens)
        if page >= res.get("totalPaginas", 1) or not itens:
            break
        page += 1
        time.sleep(DELAY_SEGUNDOS)
    return propostas


def obter_detalhe_proposta(nu_proposta):
    return get_json(
        f"{BASE_URL}/obter-proposta",
        params={"nuProposta": nu_proposta}
    ).get("resultado", {})


def normalizar_tipo_recurso(tipo_bruto):
    mapa = {
        "PROGRAMA": "Programa",
        "EMENDA INDIVIDUAL": "Emenda Individual",
        "EMENDA BANCADA OBRIGATÓRIA": "Emenda de Bancada",
        "EMENDA COMISSAO": "Emenda de Comissão",
        "EMENDA PROGRAMA": "Emenda de Programa",
        "EMENDA": "Emenda"
    }
    chave = (tipo_bruto or "").strip().upper()
    return mapa.get(chave, tipo_bruto.title() if tipo_bruto else "Não informado")


def formatar_proposta(detalhe, tipo_recurso_grupo=None):
    tipo_bruto = (tipo_recurso_grupo or detalhe.get("dsTipoRecurso") or "").strip()
    origem = "Emenda" if "EMENDA" in tipo_bruto.upper() else "Programa"
    tipo_recurso_legivel = normalizar_tipo_recurso(tipo_bruto)

    pagamentos_tratados = []
    for p in detalhe.get("pagamentos") or []:
        pagamentos_tratados.append({
            "data_pagamento": ms_para_data(p.get("dtCriacaoSiafi")),
            "parcela": p.get("nuParcela"),
            "ordem_bancaria": p.get("nuOb"),
            "valor_liquido": p.get("vlLiquido") or 0,
            "processo": p.get("nuProcesso")
        })

    pagamentos_tratados.sort(key=lambda x: x["data_pagamento"] or "", reverse=True)
    datas_validas = [p["data_pagamento"] for p in pagamentos_tratados if p["data_pagamento"]]
    ultima_data = datas_validas[0] if datas_validas else None

    parlamentares = []
    for parl in detalhe.get("parlamentares") or []:
        if isinstance(parl, dict):
            parlamentares.append({
                "nome": (parl.get("noApelidoPolitico") or parl.get("noParlamentar") or "").strip(),
                "partido": (parl.get("sgPartido") or "").strip(),
                "emenda": str(parl.get("coEmendaPolitica") or "").strip(),
                "valor_indicado": parl.get("vlIndObjeto") or 0
            })

    situacao = detalhe.get("situacao") or {}
    nu_prop = detalhe.get("nuProposta")

    return {
        "proposta": nu_prop,
        "ano": int(detalhe.get("nuAnoProposta") or ANO),
        "uf": detalhe.get("sgUf"),
        "municipio": detalhe.get("noMunicipio"),
        "entidade": detalhe.get("noEntidade"),
        "esfera": detalhe.get("coEsfera"),
        "origem": origem,
        "tipo_recurso": tipo_recurso_legivel,
        "tipo_proposta": detalhe.get("coTipoProposta"),
        "portaria": detalhe.get("nuPortaria") or None,
        "data_portaria": ms_para_data(detalhe.get("dtPortaria")),
        "situacao": situacao.get("descricaoSituacaoproposta"),
        "valor_proposta": detalhe.get("vlProposta") or 0,
        "valor_empenhado": detalhe.get("vlEmpenhado") or 0,
        "valor_pago": detalhe.get("vlPago") or 0,
        "valor_a_pagar": detalhe.get("vlPagar") or 0,
        "ultimo_pagamento": ultima_data,
        "parlamentares": parlamentares,
        "pagamentos": pagamentos_tratados,
        "url_detalhe": f"https://consultafns.saude.gov.br/#/proposta/{nu_prop}/detalhe"
    }


def executar():
    cache = carregar_cache(ARQUIVO_SAIDA)
    print(f"Consultando grupos ({UF} / IBGE='{MUNICIPIO_IBGE}' / {ANO})...")
    grupos = listar_grupos(ANO, UF, MUNICIPIO_IBGE)
    print(f"Encontrados {len(grupos)} grupos.")

    resumo_propostas = {}
    for g in grupos:
        tp_prop = g.get("coTipoProposta")
        tp_rec = g.get("dsTipoRecurso")
        if not tp_prop or not tp_rec:
            continue
        lista = listar_propostas_do_grupo(ANO, UF, MUNICIPIO_IBGE, tp_prop, tp_rec)
        print(f"  - {tp_prop} | {tp_rec}: {len(lista)} propostas")
        for item in lista:
            nu = item.get("nuProposta")
            if nu:
                item["_tipo_recurso_grupo"] = tp_rec
                resumo_propostas[nu] = item

    print(f"\nTotal de propostas únicas: {len(resumo_propostas)}")
    registros_finais = []
    novas_consultas = 0

    for idx, (nu, item_resumo) in enumerate(resumo_propostas.items(), start=1):
        cache_item = cache.get(nu)
        tipo_grupo = item_resumo.get("_tipo_recurso_grupo")

        cache_valido = (
            cache_item
            and cache_item.get("valor_a_pagar") == 0
            and cache_item.get("valor_pago") == (item_resumo.get("vlPago") or 0)
            and len(cache_item.get("pagamentos", [])) > 0
            and cache_item.get("tipo_recurso") == normalizar_tipo_recurso(tipo_grupo)
        )

        if cache_valido:
            registros_finais.append(cache_item)
            continue

        try:
            detalhe = obter_detalhe_proposta(nu)
            registros_finais.append(formatar_proposta(detalhe, tipo_grupo))
            novas_consultas += 1
        except Exception as e:
            print(f"  Erro na proposta {nu}: {e}")

        if idx % 50 == 0:
            print(f"  Processadas {idx}/{len(resumo_propostas)}...")
        time.sleep(DELAY_SEGUNDOS)

    registros_finais.sort(
        key=lambda x: (x["ultimo_pagamento"] or "", x["valor_pago"], x["valor_proposta"]),
        reverse=True
    )

    pasta = os.path.dirname(ARQUIVO_SAIDA)
    if pasta:
        os.makedirs(pasta, exist_ok=True)

    saida = {
        "atualizado_em": datetime.now(FUSO_BR).isoformat(timespec="seconds"),
        "filtros": {"ano": ANO, "uf": UF, "municipio_ibge": MUNICIPIO_IBGE or "TODOS"},
        "total_propostas": len(registros_finais),
        "propostas": registros_finais
    }

    with open(ARQUIVO_SAIDA, "w", encoding="utf-8") as f:
        json.dump(saida, f, ensure_ascii=False, indent=2)

    print(f"\nConcluído! {len(registros_finais)} propostas salvas em '{ARQUIVO_SAIDA}' ({novas_consultas} consultas).")


if __name__ == "__main__":
    executar()
