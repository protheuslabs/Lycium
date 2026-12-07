from __future__ import annotations
import json
from pathlib import Path
from typing import Iterator
import pytest
from app.config import SETTINGS
from app.course_agent_assembly import _coerce_plan_modules
from app.curriculum_benchmarks import attach_curriculum_context, compile_curriculum_benchmark_context
from app.source_corpus import compile_source_corpus_preflight


REPO_ROOT = Path(__file__).resolve().parents[3]
FIXTURE_DIR = REPO_ROOT / "packages" / "contracts" / "fixtures"


@pytest.fixture()
def isolated_local_data(tmp_path: Path) -> Iterator[None]:
    original = SETTINGS.local_data_dir
    object.__setattr__(SETTINGS, "local_data_dir", tmp_path / "lycium-local")
    try:
        yield
    finally:
        object.__setattr__(SETTINGS, "local_data_dir", original)


def read_fixture(name: str) -> dict:
    return json.loads((FIXTURE_DIR / name).read_text(encoding="utf-8"))


def _install_source_fetch_mock(monkeypatch, mapping: dict[str, str]) -> None:
    def fake_fetch(url: str) -> tuple[str, str]:
        return mapping[url], "text/html"

    monkeypatch.setattr("app.ingestion.fetch_url", fake_fetch)


def test_curriculum_context_derives_requirements_origins_and_source_slots() -> None:
    context = compile_curriculum_benchmark_context(
        prompt="Intro programming course based on college CS101 syllabi",
        source_urls=[
            "https://catalog.example.edu/courses/cs101",
            "https://university.example.edu/syllabus/cs101",
        ],
        category="college-of-engineering",
        department="computer-science",
    )

    assert context["curriculumBenchmarks"]
    assert context["requirementOrigins"]
    assert all("score" in origin for origin in context["requirementOrigins"])
    assert all("sourceConfidence" in origin for origin in context["requirementOrigins"])
    assert context["courseParityProfile"]["commonRequiredTopics"]
    assert context["sourceSlots"]
    assert context["conceptSourceCoverageMap"]
    assert all("confidence" in row for row in context["conceptSourceCoverageMap"])
    assert "benchmark_intake" in context["workflowGates"]


def test_prompt_only_synthetic_context_does_not_override_model_outline() -> None:
    context = compile_curriculum_benchmark_context(
        prompt=(
            "Create an introductory microeconomics course for college students. "
            "It should teach scarcity, opportunity cost, supply and demand, elasticity, "
            "consumer choice, production costs, market structures, externalities, and public goods."
        ),
        source_urls=[],
        category="business-management",
        department="economics",
    )
    modules = _coerce_plan_modules(
        {
            "modules": [
                {
                    "id": "module-1",
                    "title": "Module 1: Supply, Demand, and Market Equilibrium",
                    "lessonTitles": ["Demand", "Supply", "Equilibrium"],
                }
            ]
        },
        4,
        benchmark_context=context,
    )

    assert context["curriculumBenchmarks"][0]["id"] == "benchmark-generated-intake"
    assert context["requirementOrigins"] == []
    assert context["sourceSlots"] == []
    assert modules[0]["title"] == "Module 1: Supply, Demand, and Market Equilibrium"
    assert all("Students" not in module["title"] for module in modules)


def test_source_corpus_preflight_filters_irrelevant_sources() -> None:
    preflight = compile_source_corpus_preflight(
        prompt="Macroeconomics Principles covering GDP, inflation, unemployment, aggregate demand, monetary policy, and trade",
        source_urls=[
            "https://catalog.example.edu/courses/macroeconomics-principles",
            "https://example.org/gardening/herb-roasting-guide",
        ],
        source_documents=[
            {
                "url": "https://catalog.example.edu/courses/macroeconomics-principles",
                "contentType": "text/plain",
                "text": "Macroeconomics principles covers GDP, inflation, unemployment, aggregate demand, monetary policy, trade, and exchange rates.",
            },
            {
                "url": "https://example.org/gardening/herb-roasting-guide",
                "contentType": "text/plain",
                "text": "This guide explains soil preparation, basil harvesting, olive oil, roasting vegetables, and kitchen storage.",
            },
        ],
    )

    assert preflight.source_urls == ["https://catalog.example.edu/courses/macroeconomics-principles"]
    assert preflight.synthesis["metrics"]["includedSourceCount"] == 1
    assert preflight.synthesis["metrics"]["excludedSourceCount"] == 1
    assert preflight.synthesis["excludedSources"][0]["url"] == "https://example.org/gardening/herb-roasting-guide"


def test_source_corpus_preflight_records_weak_single_anchor_noise() -> None:
    preflight = compile_source_corpus_preflight(
        prompt="Data science statistics programming visualization modeling project",
        source_urls=[
            "https://datascience.example.edu/courses/statistics-modeling",
            "https://example.org/general/reading-list",
        ],
        source_documents=[
            {
                "url": "https://datascience.example.edu/courses/statistics-modeling",
                "contentType": "text/plain",
                "text": "Data science students use statistics, programming, visualization, and modeling to complete projects.",
            },
            {
                "url": "https://example.org/general/reading-list",
                "contentType": "text/plain",
                "text": "This reading list mentions programming once, but focuses on memoirs, travel writing, and weekend habits.",
            },
        ],
    )

    excluded = preflight.synthesis["excludedSources"][0]

    assert preflight.source_urls == ["https://datascience.example.edu/courses/statistics-modeling"]
    assert excluded["reasonCode"] == "weak_single_anchor_match"
    assert excluded["evidence"]["matchedAnchorTerms"] == ["programming"]
    assert preflight.synthesis["metrics"]["weakSingleAnchorExcludedCount"] == 1
    assert preflight.synthesis["exclusionReasons"] == [{"reasonCode": "weak_single_anchor_match", "count": 1}]


def test_curriculum_context_extracts_real_syllabus_structure() -> None:
    syllabus = """
    Macroeconomics Principles
    Course Description
    Students will apply GDP, inflation, unemployment, aggregate demand, fiscal policy, and monetary policy to explain economy-wide outcomes.
    Learning Outcomes
    1. Interpret GDP and national income accounting measures.
    2. Calculate inflation rates from price indexes.
    3. Explain unemployment and labor force measures.
    4. Analyze aggregate demand, aggregate supply, fiscal policy, and monetary policy.
    Topics
    Week 1: Economic measurement and GDP
    Week 2: Inflation and price indexes
    Week 3: Unemployment and labor markets
    Week 4: Aggregate demand, aggregate supply, and policy
    Prerequisites
    High school algebra and introductory economics are recommended.
    Assessment
    Students complete quizzes, data analyses, exams, and a final project.
    Optional Topics
    Exchange rate applications
    """
    context = compile_curriculum_benchmark_context(
        prompt="Macroeconomics Principles",
        source_urls=[],
        source_documents=[
            {
                "url": "https://catalog.example.edu/courses/macroeconomics-principles",
                "contentType": "text/plain",
                "text": syllabus,
            }
        ],
        category="business-management",
        department="economics",
    )
    benchmark = context["curriculumBenchmarks"][0]

    assert benchmark["extraction"]["status"] == "parsed"
    assert benchmark["extraction"]["extractor"] == "curriculum-structure-v2"
    assert benchmark["sourceType"] == "university_catalog"
    assert len(benchmark["extractedRequirements"]) >= 4
    assert "High school algebra and introductory economics are recommended" in benchmark["prerequisites"]
    assert {"quiz", "exam", "project"}.issubset(set(benchmark["assessmentTypes"]))
    assert benchmark["scheduleClues"]
    assert benchmark["optionalCandidates"]
    assert any("Inflation" in topic for topic in context["courseParityProfile"]["commonRequiredTopics"])
    assert context["sourceSlots"]


def test_course_module_outlines_are_built_from_requirement_origins() -> None:
    context = compile_curriculum_benchmark_context(
        prompt="Macroeconomics Principles",
        source_urls=[],
        source_documents=[
            {
                "url": "https://catalog.example.edu/courses/macroeconomics-principles",
                "contentType": "text/plain",
                "text": """
                Macroeconomics Principles
                Learning Outcomes
                1. Interpret GDP and national income accounting.
                2. Calculate inflation from price indexes.
                3. Analyze unemployment and labor markets.
                4. Compare fiscal and monetary policy.
                """,
            }
        ],
        category="business-management",
        department="economics",
    )
    modules = _coerce_plan_modules({"modules": [{"title": "Model invented module"}]}, 3, benchmark_context=context)

    assert modules
    assert modules[0]["planningSource"] == "benchmark_requirements"
    assert modules[0]["requirementOrigins"]
    assert modules[0]["lessonTitles"]
    assert "Model invented module" not in [module["title"] for module in modules]
