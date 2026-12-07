from __future__ import annotations



def _contains_course_materialization_payload(value: object) -> bool:
    if isinstance(value, dict):
        if any(key in value for key in ("courseWrapper", "activeGenerationPlan", "courseBuildTask", "modules", "sections", "content")):
            return True
        return any(_contains_course_materialization_payload(child) for child in value.values())
    if isinstance(value, list):
        return any(_contains_course_materialization_payload(item) for item in value)
    return False


def _source_packet() -> dict:
    return {
        "contract_version": "source-packet-v1",
        "quality": {
            "status": "usable",
            "conceptCoverageRatio": 1.0,
            "uncoveredConceptCandidates": [],
        },
        "source_documents": [
            {
                "courseSourceId": "source-motion",
                "title": "Mechanics notes",
                "url": "https://example.edu/mechanics",
                "text": (
                    "Velocity, acceleration, force, energy, momentum, vectors, free body diagrams, "
                    "laboratory measurement, and uncertainty are core mechanics concepts."
                ),
            }
        ],
    }


def _document_map_source_packet() -> dict:
    return {
        "contract_version": "source-packet-v1",
        "quality": {"status": "usable", "conceptCoverageRatio": 1.0},
        "source_documents": [
            {
                "courseSourceId": "input-source-1",
                "title": "Machine Learning Systems.pdf",
                "filename": "Machine Learning Systems.pdf",
                "url": "artifact://machine-learning-systems",
                "text": (
                    "Machine learning systems engineering covers deployment paradigms, AI workflow, "
                    "data engineering, training systems, benchmarking, and ML operations."
                ),
                "documentMap": {
                    "contractVersion": "source-document-map-v1",
                    "documentId": "ml-systems",
                    "sourceKind": "pdf",
                    "strategy": "pdf_outline",
                    "entryCount": 12,
                    "entries": [
                        {"id": "e01", "title": "Abstract", "level": 1, "order": 1, "path": ["Abstract"]},
                        {"id": "e02", "title": "Introduction", "level": 1, "order": 2, "path": ["Introduction"]},
                        {"id": "e03", "title": "Defining ML Systems", "level": 2, "order": 3, "path": ["Introduction", "Defining ML Systems"]},
                        {"id": "e04", "title": "ML Systems", "level": 1, "order": 4, "path": ["ML Systems"]},
                        {"id": "e05", "title": "The Deployment Spectrum", "level": 2, "order": 5, "path": ["ML Systems", "The Deployment Spectrum"]},
                        {"id": "e06", "title": "Cloud ML", "level": 2, "order": 6, "path": ["ML Systems", "Cloud ML"]},
                        {"id": "e07", "title": "AI Workflow", "level": 1, "order": 7, "path": ["AI Workflow"]},
                        {"id": "e08", "title": "Understanding the ML Lifecycle", "level": 2, "order": 8, "path": ["AI Workflow", "Understanding the ML Lifecycle"]},
                        {"id": "e09", "title": "Problem Definition Stage", "level": 2, "order": 9, "path": ["AI Workflow", "Problem Definition Stage"]},
                        {"id": "e10", "title": "Data Engineering", "level": 1, "order": 10, "path": ["Data Engineering"]},
                        {"id": "e11", "title": "Data Pipeline Architecture", "level": 2, "order": 11, "path": ["Data Engineering", "Data Pipeline Architecture"]},
                        {"id": "e12", "title": "References", "level": 1, "order": 12, "path": ["References"]},
                    ],
                    "quality": {"status": "usable", "coursePlanningReady": True, "topLevelEntryCount": 5},
                },
            }
        ],
    }


def _course_shell_from_wrapper(wrapper: dict) -> dict:
    return {
        "title": wrapper["title"],
        "shortDescription": wrapper["description"],
        "metadata": {
            "courseBuildTask": wrapper["courseBuildTask"],
            "courseWrapper": wrapper["courseWrapper"],
            "activeGenerationPlan": wrapper["activeGenerationPlan"],
            "scaffoldCourseId": wrapper["courseId"],
            "clusterId": wrapper["clusterId"],
            "requirementId": wrapper["requirementId"],
        },
    }
