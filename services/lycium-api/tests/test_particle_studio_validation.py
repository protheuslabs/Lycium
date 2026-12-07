from __future__ import annotations

from app.course_generation_stage_artifact_validation import _valid_particle_command, _valid_particle_document


def sample_document() -> dict:
    return {
        "version": 1,
        "id": "gas-example-v1",
        "title": "Gas example",
        "description": "A small seeded two-dimensional gas.",
        "seed": "sample-seed",
        "container": {"width": 900, "height": 560},
        "populations": [{"id": "gas", "name": "Gas", "color": "#3982d1", "count": 1, "radius": 5, "mass": 1, "temperature": 2, "placement": "random"}],
        "divider": {"enabled": False, "x": 450, "gap": 48},
        "simulation": {"timeStep": 1 / 120},
        "display": {"showMeasurements": True, "showVelocityVectors": False, "showTrails": False},
        "playback": {"speed": 1},
        "initialParticles": [{"id": "gas-1", "populationId": "gas", "x": 200, "y": 200, "vx": 1, "vy": 0}],
    }


def test_particle_document_and_explicit_initial_state_are_validated_consistently() -> None:
    document = sample_document()
    assert _valid_particle_document(document)
    document["initialParticles"][0]["x"] = 0
    assert not _valid_particle_document(document)


def test_particle_lecture_commands_are_bounded_and_reject_unknown_fields() -> None:
    assert _valid_particle_command({"type": "advance", "steps": 600})
    assert _valid_particle_command({"type": "set-divider", "enabled": False})
    assert not _valid_particle_command({"type": "advance", "steps": 100_001})
    assert not _valid_particle_command({"type": "reset", "document": sample_document()})
