"""Runs every SPARQL query in this folder against the workflow models, the measurement setup and run aplus-37.

Two independent SPARQL 1.1 engines answer each query: rdflib (Python) and Oxigraph (Rust). results.txt holds the
rdflib answers; the script exits with 1 if the engines disagree. Run with: queries/run.sh (needs uv).
"""
import csv, io, sys
from pathlib import Path

import rdflib
import pyoxigraph as ox

rdflib.NORMALIZE_LITERALS = False  # keep lexical forms (e.g. 14:22:38.7), as in the files

HERE = Path(__file__).resolve().parent
VPD = HERE.parent / "data"
SHARED, ICT = VPD / "stamp-forming", VPD / "stamp-forming" / "ict"
FILES = [SHARED / "fofa" / "workflow.ttl", ICT / "workflow-ict.ttl", SHARED / "inputs.ttl", ICT / "inputs-ict.ttl",
         SHARED / "properties.ttl", ICT / "systems.ttl", SHARED / "reference-points.ttl",
         VPD / "vpd-ap" / "vocabulary.ttl", SHARED / "vocabulary-stamp-forming.ttl", VPD / "profiles.ttl",
         VPD / "catalog.ttl"] + sorted((VPD / "demo-runs" / "run_20260401_142533").glob("*.ttl"))
STRIP = "http://purl.org/for/"


def load():
    g = rdflib.Graph()
    store = ox.Store()
    for f in FILES:
        g.parse(f, format="turtle", publicID=f.as_uri())
        store.load(path=str(f), format=ox.RdfFormat.TURTLE, base_iri=f.as_uri())
    return g, store


def cell(term, bnode):
    if term is None:
        return ""
    if isinstance(term, (rdflib.BNode, ox.BlankNode)):
        return bnode
    return (str(term) if isinstance(term, rdflib.term.Node) else term.value).replace(STRIP, "")


def key(row):
    """Compare by value: Oxigraph writes decimals canonically (400.0 -> 400), rdflib keeps the lexical form."""
    def norm(c):
        try:
            return repr(float(c))
        except ValueError:
            return c
    return [norm(c) for c in row]


def run_rdflib(g, q):
    res = g.query(q)
    names = [str(v) for v in res.vars]
    return names, [[cell(row[i], "_:b") for i in range(len(names))] for row in res]


def run_oxigraph(store, q):
    res = store.query(q)
    names = [v.value for v in res.variables]
    return names, [[cell(sol[n], "_:b") for n in names] for sol in res]


def main():
    g, store = load()
    out, problems = io.StringIO(), []
    for q in sorted(HERE.glob("*.rq")):
        text = q.read_text()
        names, rows = run_rdflib(g, text)
        _, rows_ox = run_oxigraph(store, text)
        a, b = sorted(map(key, rows)), sorted(map(key, rows_ox))
        if a != b:
            only_r = [r for r in a if r not in b]
            only_o = [r for r in b if r not in a]
            problems.append(f"{q.stem}: rdflib {len(rows)} rows, oxigraph {len(rows_ox)} rows; "
                            f"only rdflib: {only_r[:3]}, only oxigraph: {only_o[:3]}")
        out.write(f"== {q.stem}\n")
        w = csv.writer(out, lineterminator="\n")
        w.writerow(names)
        w.writerows(rows)
        out.write("\n")
    (HERE / "results.txt").write_text(out.getvalue())
    print(f"triples: {len(g)} (rdflib), {len(store)} (oxigraph); queries: {len(list(HERE.glob('*.rq')))}")
    for p in problems:
        print("MISMATCH", p)
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
