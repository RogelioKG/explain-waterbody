# /// script
# requires-python = ">=3.9"
# dependencies = []
# ///
"""統計 Unity ShaderGraph (.shadergraph / .shadersubgraph) 的節點與 Subgraph 使用量。

用法:
    uv run Tools/shadergraph_stats.py <檔案或資料夾> [...] [--json]

分類:
    - 一般節點: m_Type 結尾為 Node 者 (排除 BlockNode、SubGraphNode)
    - BlockNode: Master Stack 欄位，分開計數
    - SubGraphNode: 依 asset GUID 對應到專案中的 .shadersubgraph，並遞迴展開
    - 其他: Property、Keyword、StickyNote、Group、MaterialSlot、Target 等，標為非節點

只支援新版格式 (Unity 2020.2+，多個帶 m_Type 的 JSON 物件串接)；
解析不到任何 m_Type 物件的檔案會印警告並跳過。只用標準函式庫。
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from collections import Counter
from pathlib import Path

EXTS = (".shadergraph", ".shadersubgraph")
PREFIX = "UnityEditor.ShaderGraph."
BLOCK = "UnityEditor.ShaderGraph.BlockNode"
SUBGRAPH = "UnityEditor.ShaderGraph.SubGraphNode"
UNRECOGNIZED = "格式無法辨識（可能是舊版，請在 Unity 打開後重新存檔）"
GUID_RE = re.compile(r'"guid"\s*:\s*"([0-9a-fA-F]{32})"')
META_GUID_RE = re.compile(r"^guid:\s*([0-9a-fA-F]{32})", re.M)


def short(t: str) -> str:
    return t[len(PREFIX):] if t.startswith(PREFIX) else t


# ---------------------------------------------------------------- 解析


def iter_objects(text: str):
    """新版格式: 逐一 raw_decode 串接的 JSON 物件。"""
    dec = json.JSONDecoder()
    i, n = 0, len(text)
    while True:
        while i < n and text[i].isspace():
            i += 1
        if i >= n:
            return
        obj, i = dec.raw_decode(text, i)
        yield obj


class UnrecognizedFormat(Exception):
    pass


def extract_subgraph_guid(data: dict) -> str | None:
    """從 SubGraphNode 的 m_SerializedSubGraph (內嵌 JSON 字串) 取出 subgraph asset GUID。"""
    m = GUID_RE.search(str(data.get("m_SerializedSubGraph", "")))
    return m.group(1).lower() if m else None


def parse_graph(path: Path) -> list[tuple[str, dict]]:
    """回傳 [(m_Type, 物件), ...]；沒有任何 m_Type 物件時丟 UnrecognizedFormat。"""
    try:
        objs = list(iter_objects(path.read_text(encoding="utf-8-sig")))
    except ValueError as ex:
        raise UnrecognizedFormat(f"{UNRECOGNIZED} [{ex}]") from None
    items = [(o["m_Type"], o) for o in objs if isinstance(o, dict) and "m_Type" in o]
    if not items:
        raise UnrecognizedFormat(UNRECOGNIZED)
    return items


# ---------------------------------------------------------------- GUID 索引


def find_project_root(path: Path) -> Path | None:
    for p in [path.resolve(), *path.resolve().parents]:
        if (p / "Assets").is_dir():
            return p
    return None


_guid_index: dict[Path, dict[str, Path]] = {}


def guid_index(root: Path) -> dict[str, Path]:
    """建立 GUID -> .shadersubgraph 路徑索引 (每個專案只建一次)。"""
    if root in _guid_index:
        return _guid_index[root]
    idx: dict[str, Path] = {}
    for sub in ("Assets", "Packages", os.path.join("Library", "PackageCache")):
        base = root / sub
        if not base.is_dir():
            continue
        for dirpath, _dirs, files in os.walk(base):
            for fn in files:
                if not fn.endswith(".shadersubgraph.meta"):
                    continue
                meta = Path(dirpath) / fn
                try:
                    with open(meta, encoding="utf-8-sig", errors="replace") as fh:
                        head = fh.read(512)
                except OSError:
                    continue
                m = META_GUID_RE.search(head)
                if m:
                    idx.setdefault(m.group(1).lower(), meta.with_suffix(""))
    _guid_index[root] = idx
    return idx


def resolve_guid(guid: str, near: Path) -> Path | None:
    root = find_project_root(near)
    if root is None:
        return None
    return guid_index(root).get(guid)


# ---------------------------------------------------------------- 統計


_parse_cache: dict[Path, dict] = {}


def analyze_file(path: Path) -> dict:
    """單檔表面統計 (不展開)。"""
    path = path.resolve()
    if path in _parse_cache:
        return _parse_cache[path]
    nodes, other = Counter(), Counter()
    blocks = 0
    sub_uses: list[str] = []
    for t, data in parse_graph(path):
        if t == BLOCK:
            blocks += 1
        elif t == SUBGRAPH:
            sub_uses.append(extract_subgraph_guid(data) or "?")
        elif t.endswith("Node"):
            nodes[t] += 1
        else:
            other[t] += 1
    res = {"path": path, "nodes": nodes, "blocks": blocks,
           "sub_uses": sub_uses, "other": other}
    _parse_cache[path] = res
    return res


def expand(path: Path, stack: tuple[Path, ...] = ()) -> dict:
    """遞迴展開: 回傳展開後一般節點計數 (每次使用各算一次)。"""
    path = path.resolve()
    base = analyze_file(path)
    total = Counter(base["nodes"])
    sub_uses_total = 0
    missing: Counter = Counter()
    cycles: list[str] = []
    for guid in base["sub_uses"]:
        sub_uses_total += 1
        sp = resolve_guid(guid, path) if guid != "?" else None
        if sp is None or not sp.is_file():
            missing[guid] += 1
            continue
        sp = sp.resolve()
        if sp == path or sp in stack:
            chain = [p.name for p in (*stack, path)] + [sp.name]
            cycles.append(" -> ".join(chain))
            continue
        try:
            r = expand(sp, (*stack, path))
        except UnrecognizedFormat:
            missing[f"{sp.name} ({UNRECOGNIZED})"] += 1
            continue
        total += r["nodes"]
        sub_uses_total += r["sub_uses"]
        missing += r["missing"]
        cycles.extend(r["cycles"])
    return {"nodes": total, "sub_uses": sub_uses_total, "missing": missing, "cycles": cycles}


def build_report(path: Path) -> dict:
    a = analyze_file(path)
    e = expand(path)
    sub_counter = Counter(a["sub_uses"])
    subs = []
    for guid, n in sub_counter.most_common():
        sp = resolve_guid(guid, path) if guid != "?" else None
        subs.append({"guid": guid, "count": n,
                     "name": sp.name if sp else None,
                     "path": str(sp) if sp else None,
                     "found": bool(sp and sp.is_file())})
    return {
        "path": str(a["path"]),
        "node_count": sum(a["nodes"].values()),
        "nodes": dict(a["nodes"].most_common()),
        "block_count": a["blocks"],
        "subgraph_node_count": len(a["sub_uses"]),
        "subgraph_distinct": len(sub_counter),
        "subgraphs": subs,
        "expanded": {
            "node_count": sum(e["nodes"].values()),
            "subgraph_uses_recursive": e["sub_uses"],
            "nodes": dict(e["nodes"].most_common()),
            "missing_subgraphs": dict(e["missing"]),
            "cycles": e["cycles"],
        },
        "other_non_node": dict(a["other"].most_common()),
    }


# ---------------------------------------------------------------- 輸出


def table(counter: dict, indent: str = "    ") -> list[str]:
    if not counter:
        return [indent + "(無)"]
    w = max(len(short(k)) for k in counter)
    return [f"{indent}{short(k):<{w}}  {v:>5}" for k, v in
            sorted(counter.items(), key=lambda kv: (-kv[1], kv[0]))]


def collapse_slots(other: dict) -> dict:
    """文字輸出時把各種 MaterialSlot 合併成一行。"""
    out, slots = {}, 0
    for k, v in other.items():
        if k.endswith("MaterialSlot"):
            slots += v
        else:
            out[k] = v
    if slots:
        out["(MaterialSlot 合計)"] = slots
    return out


def render_text(r: dict) -> str:
    L = [f"=== {r['path']}",
         f"  一般節點: {r['node_count']} 個，{len(r['nodes'])} 種"]
    L += table(r["nodes"])
    L.append(f"  BlockNode (Master Stack): {r['block_count']}")
    L.append(f"  SubGraphNode: {r['subgraph_node_count']} 個，{r['subgraph_distinct']} 種")
    for s in r["subgraphs"]:
        if s["found"]:
            L.append(f"    {s['count']:>3} x {s['name']}  ({s['path']})")
        else:
            L.append(f"    {s['count']:>3} x [找不到] guid={s['guid']}")
    ex = r["expanded"]
    L.append(f"  展開 Subgraph 後一般節點總數: {ex['node_count']}"
             f" (遞迴 Subgraph 使用次數 {ex['subgraph_uses_recursive']})")
    if ex["missing_subgraphs"]:
        L.append("    找不到的 Subgraph (未計入): " +
                 ", ".join(f"{g} x{n}" for g, n in ex["missing_subgraphs"].items()))
    for c in ex["cycles"]:
        L.append(f"    循環引用 (未展開): {c}")
    L.append("  非節點物件:")
    L += table(collapse_slots(r["other_non_node"]))
    return "\n".join(L)


def summarize(reports: list[dict]) -> dict:
    nodes, ex_nodes, other, subs = Counter(), Counter(), Counter(), Counter()
    blocks = sub_nodes = 0
    for r in reports:
        nodes.update(r["nodes"])
        ex_nodes.update(r["expanded"]["nodes"])
        other.update(r["other_non_node"])
        blocks += r["block_count"]
        sub_nodes += r["subgraph_node_count"]
        for s in r["subgraphs"]:
            subs[s["name"] or f"guid={s['guid']}"] += s["count"]
    return {
        "file_count": len(reports),
        "node_count": sum(nodes.values()),
        "nodes": dict(nodes.most_common()),
        "block_count": blocks,
        "subgraph_node_count": sub_nodes,
        "subgraph_distinct": len(subs),
        "subgraphs": dict(subs.most_common()),
        "expanded_node_count": sum(ex_nodes.values()),
        "other_non_node": dict(other.most_common()),
    }


def render_summary(s: dict) -> str:
    L = [f"=== 總計 ({s['file_count']} 個檔案)",
         f"  一般節點: {s['node_count']} 個，{len(s['nodes'])} 種"]
    L += table(s["nodes"])
    L.append(f"  BlockNode: {s['block_count']}")
    L.append(f"  SubGraphNode: {s['subgraph_node_count']} 個，{s['subgraph_distinct']} 種")
    L += table(s["subgraphs"])
    L.append(f"  展開 Subgraph 後一般節點總數: {s['expanded_node_count']}")
    L.append("  非節點物件:")
    L += table(collapse_slots(s["other_non_node"]))
    return "\n".join(L)


# ---------------------------------------------------------------- main


def collect(paths: list[str]) -> tuple[list[Path], bool]:
    files, has_dir = [], False
    for p in map(Path, paths):
        if p.is_dir():
            has_dir = True
            files += sorted(f for f in p.rglob("*") if f.suffix in EXTS and f.is_file())
        elif p.is_file():
            files.append(p)
        else:
            print(f"找不到: {p}", file=sys.stderr)
    return files, has_dir


def main() -> int:
    ap = argparse.ArgumentParser(description="統計 Unity ShaderGraph 節點與 Subgraph 使用量")
    ap.add_argument("paths", nargs="+", help=".shadergraph / .shadersubgraph 檔案或資料夾")
    ap.add_argument("--json", action="store_true", help="輸出 JSON")
    args = ap.parse_args()

    files, has_dir = collect(args.paths)
    if not files:
        print("沒有找到 ShaderGraph 檔案", file=sys.stderr)
        return 1

    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass

    reports, skipped, errors = [], [], []
    for f in files:
        try:
            reports.append(build_report(f))
        except UnrecognizedFormat as ex:  # 跳過，不算成 0 個節點
            print(f"[警告] {f}: {ex}", file=sys.stderr)
            skipped.append({"path": str(f), "reason": str(ex)})
        except Exception as ex:  # 單檔失敗不中斷
            errors.append({"path": str(f), "error": f"{type(ex).__name__}: {ex}"})

    summary = summarize(reports) if has_dir else None

    if args.json:
        out = {"files": reports, "skipped": skipped, "errors": errors}
        if summary:
            out["summary"] = summary
        json.dump(out, sys.stdout, ensure_ascii=False, indent=2)
        print()
    else:
        print("\n\n".join(render_text(r) for r in reports))
        for e in errors:
            print(f"\n[錯誤] {e['path']}: {e['error']}")
        if summary:
            print("\n" + render_summary(summary))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
