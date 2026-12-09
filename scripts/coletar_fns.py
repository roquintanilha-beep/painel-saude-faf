import json
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from urllib.parse import quote
import requests

# ================= CONFIGURAÇÃO =================
ANO = int(os.getenv("FNS_ANO", "2026"))
UF = os.getenv("FNS_UF", "RJ")
MUNICIPIO_IBGE = os.getenv("FNS_MUNICIPIO_IBGE", "").strip()  # Vazio = todos os municípios da UF
ARQUIVO_SAIDA = os.getenv("FNS_SAIDA", "public/data/repasses_faf.json")
MAX_WORKERS = int(os.getenv("FNS_WORKERS", "5"))
DELAY_LISTAGEM = 0.2
DELAY_DETALHE = 0.08
# ================================================

BASE_URL = "https://consultafns.saude.gov.br/recursos/proposta"
FUSO_BR = timezone(timedelta(hours=-3))
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    "Accept": "application/json, text/plain, */*",
    "Referer": "https://consultafns.saude.gov.br/"
}

_thread_local = threading.local()


def get_session():
    if not hasattr(_thread_local, "session"):
        s = requests.Session()
        s.headers.update(HEADERS)
        _thread_local.session = s
    return _thread_local.session


def get_json(url, params=None, tentativas=4):
    session = get_session()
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
        time.sleep(DELAY_LISTAGEM)
    return grupos


def listar_propostas_do_grupo(ano, uf, ibge, tp_proposta, tp_recurso):
    propostas = []
    page = 1
    tp_prop_enc = quote(tp_proposta, safe="")
    tp_rec_enc = quote(tp_recurso, safe="")
    usar_codificacao_simples = False

    while True:
        params = {
            "ano": ano,
            "coEsfera": "",
            "coMunicipioIbge": ibge,
            "count": 100,
            "page": page,
            "sgUf": uf,
            "tpProposta": tp_proposta if usar_codificacao_simples else tp_prop_enc,
            "tpRecurso": tp_recurso if usar_codificacao_simples else tp_rec_enc
        }
        res = get_json(f"{BASE_URL}/consultar", params=params).get("resultado", {})
        itens = res.get("itensPagina", [])

        if page == 1 and not itens and not usar_codificacao_simples:
            usar_codificacao_simples = True
            params["tpProposta"] = tp_proposta
            params["tpRecurso"] = tp_recurso
            res = get_json(f"{BASE_URL}/consultar", params=params).get("resultado", {})
            itens = res.get("itensPagina", [])

        propostas.extend(itens)
        if page >= res.get("totalPaginas", 1) or not itens:
            break
        page += 1
        time.sleep(DELAY_LISTAGEM)
    return propostas


def obter_detalhe_proposta(nu_proposta):
    time.sleep(DELAY_DETALHE)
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
            "parcela": p.get("nuParcela") or "",
            "ordem_bancaria": p.get("nuOb") or "",
            "valor_liquido": p.get("vlLiquido") or 0,
            "processo": p.get("nuProcesso") or ""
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
    nu_prop = str(detalhe.get("nuProposta") or "").strip()
    uf = (detalhe.get("sgUf") or UF).strip()
    esfera = (detalhe.get("coEsfera") or "").strip()
    municipio = (detalhe.get("noMunicipio") or "").strip()
    if not municipio:
        municipio = f"ESTADO ({uf})" if esfera.upper() == "ESTADUAL" else "NÃO INFORMADO"

    return {
        "proposta": nu_prop,
        "ano": int(detalhe.get("nuAnoProposta") or ANO),
        "uf": uf,
        "municipio": municipio,
        "entidade": (detalhe.get("noEntidade") or "").strip(),
        "esfera": esfera,
        "origem": origem,
        "tipo_recurso": tipo_recurso_legivel,
        "tipo_proposta": (detalhe.get("coTipoProposta") or "").strip(),
        "portaria": detalhe.get("nuPortaria") or None,
        "data_portaria": ms_para_data(detalhe.get("dtPortaria")),
        "situacao": (situacao.get("descricaoSituacaoproposta") or "Não informada").strip(),
        "valor_proposta": detalhe.get("vlProposta") or 0,
        "valor_empenhado": detalhe.get("vlEmpenhado") or 0,
        "valor_pago": detalhe.get("vlPago") or 0,
        "valor_a_pagar": detalhe.get("vlPagar") or 0,
        "ultimo_pagamento": ultima_data,
        "parlamentares": parlamentares,
        "pagamentos": pagamentos_tratados,
        "url_detalhe": f"https://consultafns.saude.gov.br/#/proposta/{nu_prop}/detalhe"
    }


def consultar_item(nu, tipo_grupo, cache_item):
    try:
        detalhe = obter_detalhe_proposta(nu)
        return formatar_proposta(detalhe, tipo_grupo), False
    except Exception as e:
        print(f"  Erro na proposta {nu}: {e}")
        return cache_item, True


def executar():
    inicio = time.time()
    cache = carregar_cache(ARQUIVO_SAIDA)
    escopo = MUNICIPIO_IBGE or "TODOS"
    print(f"Consultando grupos ({UF} / IBGE='{escopo}' / {ANO})...")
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
    fila_consulta = []

    for nu, item_resumo in resumo_propostas.items():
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
        else:
            fila_consulta.append((nu, tipo_grupo, cache_item))

    print(f"Reaproveitadas do cache: {len(registros_finais)} | A consultar no FNS: {len(fila_consulta)}")
    erros = 0

    if fila_consulta:
        with ThreadPoolExecutor(max_workers=MAX_WORKERS) as executor:
            futuros = {
                executor.submit(consultar_item, nu, tp, c_item): nu
                for nu, tp, c_item in fila_consulta
            }
            for idx, futuro in enumerate(as_completed(futuros), start=1):
                registro, teve_erro = futuro.result()
                if teve_erro:
                    erros += 1
                if registro:
                    registros_finais.append(registro)
                if idx % 200 == 0 or idx == len(fila_consulta):
                    print(f"  Consultadas {idx}/{len(fila_consulta)} ({time.time() - inicio:.0f}s)...")

    registros_finais.sort(
        key=lambda x: (x["ultimo_pagamento"] or "", x["valor_pago"], x["valor_proposta"]),
        reverse=True
    )

    pasta = os.path.dirname(ARQUIVO_SAIDA)
    if pasta:
        os.makedirs(pasta, exist_ok=True)

    saida = {
        "atualizado_em": datetime.now(FUSO_BR).isoformat(timespec="seconds"),
        "filtros": {"ano": ANO, "uf": UF, "municipio_ibge": escopo},
        "total_propostas": len(registros_finais),
        "propostas": registros_finais
    }

    with open(ARQUIVO_SAIDA, "w", encoding="utf-8") as f:
        json.dump(saida, f, ensure_ascii=False, separators=(",", ":"))

    tamanho_mb = os.path.getsize(ARQUIVO_SAIDA) / (1024 * 1024)
    print(
        f"\nConcluído em {time.time() - inicio:.1f}s! "
        f"{len(registros_finais)} propostas salvas ({tamanho_mb:.2f} MB) | Erros: {erros}."
    )


if __name__ == "__main__":
    executar()
