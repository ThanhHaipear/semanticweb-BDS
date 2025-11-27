
# Semantic Real Estate (RDF + OWL + SPARQL) – Starter

This kit gives you:
- Ontology: `rdf/ontology.ttl`
- Sample data: `rdf/data.ttl`
- SHACL: `rdf/shacl.ttl`
- R2RML mapping (SQL -> RDF): `mapping/mapping.r2rml.ttl`
- Frontend (HTML+JS) + Node proxy: `frontend/`

## 0) Requirements
- Java 11+
- Node.js 18+
- curl

## 1) Download & Run Apache Jena Fuseki
- Download fuseki from: https://jena.apache.org/download/
- Extract and run:
  ```bash
  ./fuseki-server
  ```
- Open UI: http://localhost:3030

## 2) Create dataset
- In the Fuseki UI, create a dataset named **bds** (persistent TDB2 is recommended).

## 3) Load ontology + data
From the project root:
```bash
chmod +x scripts/load.sh
./scripts/load.sh bds
```
This uses HTTP Graph Store to POST Turtle files to `http://localhost:3030/bds/data`.

## 4) Test SPARQL
- Query endpoint: `http://localhost:3030/bds/sparql`
- Try any query from `rdf/queries.sparql` (copy and run in the Fuseki UI).

## 5) Frontend demo (with proxy to avoid CORS)
From `frontend/`:
```bash
npm i
npm run dev
```
Open http://localhost:5173 and click **Query**. The dev server proxies `/sparql` to `http://localhost:3030/bds/sparql` (change via env `FUSEKI_SPARQL`).

## 6) Import from SQL (R2RML)
- Adjust `mapping/mapping.r2rml.ttl` to your table/columns.
- Use an R2RML tool (Ontop, R2RML-F, etc.) to materialize RDF from your RDBMS, then POST to Fuseki similar to step (3).

## 7) Next steps
- Extend the ontology (amenities, legal status, fees, images, etc.).
- Add SHACL validation in your pipeline.
- For search at scale: enable Jena Text (Lucene) for title/description full-text queries.
- Consider named graphs per import batch for easy upserts/deletes.
