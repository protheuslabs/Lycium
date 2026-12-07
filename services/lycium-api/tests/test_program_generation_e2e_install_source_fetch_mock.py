from __future__ import annotations
from typing import Any


def _install_source_fetch_mock(monkeypatch, mapping: dict[str, str]) -> None:
    def fake_fetch(url: str) -> tuple[str, str]:
        return mapping[url], "text/html"

    monkeypatch.setattr("app.ingestion.fetch_url", fake_fetch)


def _flatten_requirements(requirements: list[dict]) -> list[dict]:
    flattened: list[dict] = []
    for requirement in requirements:
        flattened.append(requirement)
        if requirement.get("type") == "requirement_set":
            flattened.extend(_flatten_requirements(requirement.get("requirements") or []))
    return flattened


def _course_requirements(program: dict) -> list[dict]:
    rows: list[dict] = []
    for group in program.get("requirementGroups") or []:
        rows.extend(_flatten_requirements(group.get("requirements") or []))
    return [row for row in rows if row.get("type") == "complete_course"]


def _source_gap_concepts(shell: dict[str, Any]) -> list[str]:
    metadata = shell["structure"].get("metadata") if isinstance(shell["structure"].get("metadata"), dict) else {}
    gaps = metadata.get("sourceGaps") if isinstance(metadata.get("sourceGaps"), list) else []
    needs = gaps[0].get("conceptSourceNeeds") if gaps and isinstance(gaps[0], dict) else []
    concepts = []
    for need in needs if isinstance(needs, list) else []:
        if isinstance(need, dict):
            text = " ".join(str(value) for value in need.values() if isinstance(value, str))
            if text.strip():
                concepts.append(text.strip())
    return concepts or [str(shell["title"])]


def _source_packet_for_shell(shell: dict[str, Any]) -> dict[str, Any]:
    concepts = _source_gap_concepts(shell)
    concept_text = "; ".join(concepts)
    documents = [
        {
            "url": f"https://example.edu/source-packets/{shell['id']}/overview",
            "title": f"{shell['title']} overview",
            "text": f"This source covers {concept_text}. It explains definitions, prerequisite context, worked examples, and assessment expectations.",
        },
        {
            "url": f"https://example.edu/source-packets/{shell['id']}/practice",
            "title": f"{shell['title']} practice",
            "text": f"This source covers {concept_text}. It includes practice tasks, project evidence, lab-style reasoning, and source-backed review.",
        },
        {
            "url": f"https://example.edu/source-packets/{shell['id']}/assessment",
            "title": f"{shell['title']} assessment",
            "text": f"This source covers {concept_text}. It supports quiz questions, mastery checks, summary concepts, and capstone preparation.",
        },
    ]
    return {
        "contract_version": "source-packet-v1",
        "source_urls": [document["url"] for document in documents],
        "quality": {
            "status": "usable",
            "conceptCoverageRatio": 1,
            "conceptCandidateCount": len(concepts),
            "coveredConceptCandidateCount": len(concepts),
            "uncoveredConceptCandidates": [],
        },
        "source_documents": documents,
    }


def _questions(topic: str) -> list[dict[str, Any]]:
    return [
        {
            "id": f"q{index}",
            "question": f"Which answer best applies {topic} in a source-backed course? {index}",
            "options": [f"{topic} source-backed reasoning", "Unrelated campus logistics", "Unsupported opinion", "Placeholder response"],
            "answers": [0],
        }
        for index in range(1, 11)
    ]


def _generated_course_from_shell(resume_course: dict[str, Any], source_packet: dict[str, Any]) -> dict[str, Any]:
    title = str(resume_course.get("title") or "Generated shell course")
    source_records = [
        {
            "id": f"input-source-{index}",
            "type": "web",
            "title": str(document.get("title") or f"Source {index}"),
            "url": str(document.get("url")),
        }
        for index, document in enumerate(source_packet["source_documents"], start=1)
    ]
    source_ids = [source["id"] for source in source_records]
    topics = [f"{title} foundations", f"{title} practice", f"{title} assessment"]
    modules = []
    for index, topic in enumerate(topics, start=1):
        section_id = f"module-{index}-lesson"
        explanation = (
            f"{topic} connects the submitted source packet to a teachable course sequence. Learners begin by identifying "
            "the core terms, then compare source-backed examples, then practice applying the idea under realistic constraints. "
            "The important move is not memorizing a label; it is using evidence from the accepted sources to explain what the "
            "concept means, where it applies, what assumptions shape it, and how a learner would demonstrate mastery. "
            "This section asks the learner to produce a short explanation, solve one applied prompt, and cite which source "
            "supports the reasoning."
        )
        modules.append(
            {
                "id": f"module-{index}",
                "title": f"Module {index}: {topic.title()}",
                "sourceIds": source_ids,
                "sections": [
                    {
                        "id": section_id,
                        "title": topic.title(),
                        "pageType": "learn",
                        "sectionType": "lesson",
                        "sourceIds": source_ids,
                        "content": [
                            {"type": "text", "heading": "Explanation", "value": explanation, "sourceIds": [source_ids[0]]},
                            {
                                "type": "text",
                                "heading": "Worked example",
                                "value": (
                                    f"Example: a learner uses {topic} to compare two source-backed claims, identify the strongest evidence, "
                                    "and explain what additional information would change the decision."
                                ),
                                "sourceIds": [source_ids[1]],
                            },
                            {
                                "type": "text",
                                "heading": "Practice",
                                "value": (
                                    f"Practice: write a short source-backed explanation of {topic}, then convert the explanation into one "
                                    "quiz question and one portfolio artifact requirement."
                                ),
                                "sourceIds": [source_ids[2]],
                            },
                            {"type": "heading", "title": "Concepts introduced", "sourceIds": source_ids},
                            {
                                "type": "conceptCard",
                                "title": topic.title(),
                                "description": f"A source-backed concept used to build capability in {title}.",
                                "sourceIds": [source_ids[0]],
                            },
                        ],
                    },
                    {
                        "id": f"module-{index}-quiz",
                        "title": f"Quiz: {topic.title()}",
                        "pageType": "apply",
                        "sectionType": "assessment",
                        "sourceIds": [source_ids[0]],
                        "content": [{"type": "quiz", "questions": _questions(topic), "sourceIds": [source_ids[0]]}],
                    },
                    {
                        "id": f"module-{index}-summary",
                        "title": f"Module {index} Summary",
                        "pageType": "learn",
                        "sectionType": "summary",
                        "sourceIds": source_ids,
                        "content": [
                            {"type": "heading", "title": "Module concepts", "sourceIds": source_ids},
                            {
                                "type": "conceptCard",
                                "title": topic.title(),
                                "description": f"Review concept for {topic}.",
                                "sourceSectionId": section_id,
                                "sourceIds": [source_ids[0]],
                            },
                        ],
                    },
                ],
            }
        )
    return {
        "title": title,
        "shortDescription": f"A generated source-backed buildout of the program course shell {title}.",
        "difficultyLevel": str(resume_course.get("difficultyLevel") or "undergrad"),
        "category": str(resume_course.get("category") or "natural-sciences-mathematics"),
        "department": str(resume_course.get("department") or "biology"),
        "tags": ["program shell", "source-backed", "generated"],
        "sourceIds": source_ids,
        "sourceRecords": source_records,
        "metadata": {
            **(resume_course.get("metadata") if isinstance(resume_course.get("metadata"), dict) else {}),
            "sourceGaps": [],
            "status": "generated",
            "pacingLabel": "Module",
            "scope": {
                "audience": "self-directed learner",
                "level": str(resume_course.get("difficultyLevel") or "undergrad"),
                "duration": "240 minutes",
                "outcome": f"Build source-backed capability in {title}.",
            },
            "requirementOrigins": [
                {
                    "requirementId": f"req-{index}",
                    "originType": "expert_review",
                    "evidenceRefs": [source_id],
                }
                for index, source_id in enumerate(source_ids, start=1)
            ],
            "sourceSlots": [
                {
                    "requiredConceptId": f"concept-{index}",
                    "title": topic.title(),
                    "primarySourceId": source_ids[0],
                    "fallbackSourceIds": source_ids[1:],
                    "replacementPolicy": "review_required",
                }
                for index, topic in enumerate(topics, start=1)
            ],
            "sourceCorpusSynthesis": {
                "sourcePacket": {
                    "contractVersion": "source-packet-v1",
                    "quality": source_packet["quality"],
                }
            },
        },
        "modules": modules,
    }
