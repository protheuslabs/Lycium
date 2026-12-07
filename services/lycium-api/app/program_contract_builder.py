"""Compatibility imports for program contract builder. Abstractions are organized by responsibility."""

from __future__ import annotations
import re
from typing import Any
from app.program_contract_group_rules import PROGRAM_GROUP_RULES
from app.program_course_scaffold import apply_existing_course_links, build_course_scaffold_plan
from app.program_contract_inputs import (
    IMPORTANCE_RANK,
    PROGRAM_BRIEF_CONTRACT_VERSION,
    REQUIREMENT_GROUP_PLAN_CONTRACT_VERSION,
    FALLBACK_STOPWORDS,
    TITLE_REPLACEMENTS,
    REQUIREMENT_TITLE_PREFIX,
    _slugify,
    _items,
    _normalize_program_level,
    _program_type_for_goal,
    _program_field_for_goal,
    _readable_title,
    _smart_title,
    _goal_focus_title,
    _program_title_for_goal,
    _origin_title,
    _canonical_requirement_title,
    _origin_importance,
    _origin_score,
    _extract_requirement_origins,
    _concepts_from_title,
)
from app.program_contract_requirements import (
    _fallback_template_terms,
    _fallback_course_terms,
    _course_requirement_from_origin,
    _fallback_course_requirement,
)
from app.program_contract_groups import (
    _group_key_for_requirement,
    _fallback_group_label,
    _group_requirements,
    _checkpoint_group,
    _capstone_group,
    _dependency_edges,
)
from app.program_contract_planning import (
    _target_audience_for,
    _brief_course_signals,
    _brief_group_plan,
    _requirement_theme,
    _group_plan_from_group,
    _planned_checkpoint_group,
    _planned_capstone_group,
    _group_plan_edges,
    build_requirement_group_plan,
    build_program_brief,
    build_program_contract,
)
