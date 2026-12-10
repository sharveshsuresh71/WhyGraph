
import relate
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "data" / "whygraph.rl"

PEOPLE = [
    {"id": "person-alex", "name": "Alex Morgan"},
    {"id": "person-sam", "name": "Sam Rivera"},
    {"id": "person-jordan", "name": "Jordan Lee"},
]

TOPICS = [
    {"id": "topic-databases", "name": "Database Architecture"},
    {"id": "topic-postgres", "name": "PostgreSQL"},
    {"id": "topic-graph", "name": "Knowledge Graphs"},
    {"id": "topic-privacy", "name": "Data Privacy"},
]

DECISIONS = [
    {
        "id": "decision-database",
        "title": "Choose PostgreSQL for the application",
        "reason": "Reliable relational storage and transaction support",
    },
    {
        "id": "decision-local",
        "title": "Keep personal knowledge data local",
        "reason": "Protect private notes and conversations",
    },
]

NOTES = [
    {
        "id": "note-001",
        "title": "Database research",
        "content": "Alex compared PostgreSQL with other database options. Sam recommended PostgreSQL for reliable transactions.",
    },
    {
        "id": "note-002",
        "title": "Graph database idea",
        "content": "Jordan introduced knowledge graphs as a way to connect notes, people and decisions.",
    },
    {
        "id": "note-003",
        "title": "Privacy requirement",
        "content": "Personal knowledge should remain on the local device without mandatory cloud storage.",
    },
    {
        "id": "note-004",
        "title": "Database decision",
        "content": "The project selected PostgreSQL after comparing reliability and transaction support.",
    },
    {
        "id": "note-005",
        "title": "Knowledge graph prototype",
        "content": "The team explored connecting decisions to their original research and supporting notes.",
    },
]

SOURCES = [
    {
        "id": "source-001",
        "title": "Database comparison research",
        "source_type": "fictional_demo_note",
    },
    {
        "id": "source-002",
        "title": "Knowledge graph discussion",
        "source_type": "fictional_demo_note",
    },
]

def main():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = relate.connect(str(DB_PATH))

    try:
        existing = db.execute(
            "MATCH (n:Note) RETURN count(n) AS total"
        ).single()["total"]

        if existing:
            print(
                f"Database already contains {existing} notes. "
                "No demo data was added."
            )
            return

        for person in PEOPLE:
            db.execute(
                """
                CREATE (n:Person {
                    id: $id,
                    name: $name,
                    confidence: 'Explicit',
                    demo: true
                })
                """,
                person,
            )

        for topic in TOPICS:
            db.execute(
                """
                CREATE (n:Topic {
                    id: $id,
                    name: $name,
                    confidence: 'Explicit',
                    demo: true
                })
                """,
                topic,
            )

        for decision in DECISIONS:
            db.execute(
                """
                CREATE (n:Decision {
                    id: $id,
                    title: $title,
                    reason: $reason,
                    confidence: 'Explicit',
                    demo: true
                })
                """,
                decision,
            )

        for note in NOTES:
            db.execute(
                """
                CREATE (n:Note {
                    id: $id,
                    title: $title,
                    content: $content,
                    source_type: 'fictional_demo',
                    confidence: 'Explicit',
                    demo: true
                })
                """,
                note,
            )

        for source in SOURCES:
            db.execute(
                """
                CREATE (n:Source {
                    id: $id,
                    title: $title,
                    source_type: $source_type,
                    confidence: 'Explicit',
                    demo: true
                })
                """,
                source,
            )

        relationships = [
            ("person-sam", "RECOMMENDED", "decision-database"),
            ("person-alex", "MADE_DECISION", "decision-database"),
            ("person-jordan", "INTRODUCED", "topic-graph"),
            ("decision-database", "ABOUT", "topic-postgres"),
            ("decision-local", "ABOUT", "topic-privacy"),
            ("note-001", "ABOUT", "topic-databases"),
            ("note-001", "SUPPORTS", "decision-database"),
            ("note-002", "ABOUT", "topic-graph"),
            ("note-003", "ABOUT", "topic-privacy"),
            ("note-003", "SUPPORTS", "decision-local"),
            ("note-004", "SUPPORTS", "decision-database"),
            ("note-005", "ABOUT", "topic-graph"),
            ("note-001", "RECORDED_IN", "source-001"),
            ("note-002", "RECORDED_IN", "source-002"),
        ]

        for source, relation, target in relationships:
            db.execute(
                f"""
                MATCH (a {{id: $source}})
                MATCH (b {{id: $target}})
                CREATE (a)-[r:{relation} {{
                    confidence: 'Explicit',
                    extraction_method: 'fictional_demo_seed',
                    verification_status: 'demo'
                }}]->(b)
                """,
                {"source": source, "target": target},
            )

        print("WhyGraph fictional demo graph created.")

        for label in ["Person", "Note", "Topic", "Decision", "Source"]:
            result = db.execute(
                f"MATCH (n:{label}) RETURN count(n) AS total"
            ).single()
            print(f"{label}: {result['total']}")

        result = db.execute(
            "MATCH ()-[r]->() RETURN count(r) AS total"
        ).single()

        print(f"Relationships: {result['total']}")

    finally:
        db.close()

if __name__ == "__main__":
    main()
