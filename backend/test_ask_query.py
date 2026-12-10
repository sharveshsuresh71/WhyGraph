import relate

db = relate.connect("../data/whygraph.rl")

query = """
MATCH (p:Person)-[:RECOMMENDED]->(d:Decision)<-[:SUPPORTS]-(n:Note)
RETURN
    p.name AS person,
    d.title AS decision,
    n.title AS evidence_note,
    n.content AS evidence
"""

rows = list(db.execute(query))

print("\nMATCHING EVIDENCE")
print("=================")

for row in rows:
    print(dict(row))

print("\nTotal evidence records:", len(rows))

db.close()
