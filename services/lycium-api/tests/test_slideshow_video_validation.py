from app.course_generation_stage_artifact_validation import _validate_generated_presentation


def _presentation(url: str, mode: str = "excerpt", start: int = 750, end: int = 855) -> dict:
    return {
        "version": 1,
        "id": "video-test",
        "title": "Video test",
        "theme": "scientific-blue",
        "assets": [],
        "courseAssociation": {"courseId": "", "lessonId": "", "resourceIds": []},
        "slides": [{
            "id": "slide-1", "title": "Lesson", "layout": "blank", "background": "#ffffff",
            "notes": "", "learningObjectives": [], "objects": [{
                "id": "video-1", "type": "slide-video", "videoReference": {"url": url, "title": "Clip", "mode": mode, "startSeconds": start, "endSeconds": end},
                "x": 0, "y": 0, "width": 1280, "height": 720, "rotation": 0, "layer": 0, "locked": True,
                "style": {"stroke": "transparent", "fill": "transparent", "strokeWidth": 0, "opacity": 1, "dash": "solid", "fontSize": 24, "fontWeight": 400, "fontFamily": "sans-serif", "textAlign": "left"},
                "instanceId": "instance-1", "lineageId": "lineage-1",
            }],
        }],
    }


def test_video_player_accepts_direct_https_and_supported_youtube_clip_references():
    assert _validate_generated_presentation(_presentation("https://media.example/lesson.mp4?token=abc")) is None
    assert _validate_generated_presentation(_presentation("https://www.youtube.com/watch?v=abcdefghijk")) is None


def test_video_player_rejects_deceptive_sources_and_out_of_range_clip_bounds():
    for url in ("http://media.example/lesson.mp4", "https://youtube.com.evil.example/embed/abcdefghijk", "https://notyoutube.com/watch?v=abcdefghijk", "https://media.example/player.html"):
        assert _validate_generated_presentation(_presentation(url))
    invalid = _presentation("https://media.example/lesson.mp4")
    invalid["slides"][0]["objects"][0]["videoReference"]["endSeconds"] = 86_401
    assert _validate_generated_presentation(invalid)


def test_video_player_rejects_an_excerpt_with_missing_or_reversed_bounds():
    assert _validate_generated_presentation(_presentation("https://media.example/lesson.mp4", end=750))
    missing = _presentation("https://media.example/lesson.mp4")
    del missing["slides"][0]["objects"][0]["videoReference"]["endSeconds"]
    assert _validate_generated_presentation(missing)


def test_slideshow_rejects_more_than_one_playback_driving_video_per_slide():
    value = _presentation("https://media.example/lesson.mp4")
    duplicate = dict(value["slides"][0]["objects"][0])
    duplicate.update({"id": "video-2", "instanceId": "instance-2", "lineageId": "lineage-2"})
    value["slides"][0]["objects"].append(duplicate)
    assert _validate_generated_presentation(value) == "A Slideshow slide can contain only one playback-driving video."


def test_video_player_validates_caption_transcript_and_clip_chapter_metadata():
    value = _presentation("https://media.example/lesson.mp4")
    reference = value["slides"][0]["objects"][0]["videoReference"]
    reference.update({"transcript": "Reviewed transcript.", "transcriptUrl": "https://media.example/lesson.txt", "captionTracks": [{"src": "https://media.example/lesson.vtt", "label": "English", "language": "en", "default": True}], "chapters": [{"startSeconds": 750, "title": "Opening"}, {"startSeconds": 810, "title": "Example"}]})
    assert _validate_generated_presentation(value) is None
    reference["captionTracks"][0]["src"] = "javascript:alert(1)"
    assert _validate_generated_presentation(value)


def test_slideshow_accepts_a_valid_readonly_reaction_play_cue():
    value = _presentation("https://media.example/lesson.mp4")
    slide = value["slides"][0]
    slide["notes"] = "Watch the balanced reaction."
    slide["lecture"] = {"sentences": [{"id": "reaction-start", "text": slide["notes"]}], "cues": [{"sentenceId": "reaction-start", "targetLineageId": "reaction-lineage", "operation": {"type": "play-reaction"}}]}
    slide["objects"] = [{
        "id": "reaction-1", "type": "slide-application", "applicationId": "reaction-studio",
        "config": {"reactionDocument": {"version": 1, "reactants": [{"id": "h2", "formula": "H2", "coefficient": 2, "charge": 0, "phase": "gas"}, {"id": "o2", "formula": "O2", "coefficient": 1, "charge": 0, "phase": "gas"}], "products": [{"id": "h2o", "formula": "H2O", "coefficient": 2, "charge": 0, "phase": "liquid"}], "particleQuantities": {"h2": 5, "o2": 2}, "quantityInputs": []}},
        "interactionMode": "readonly", "permissions": {"allowInteraction": False, "allowAssistance": False},
        "x": 0, "y": 0, "width": 1280, "height": 720, "rotation": 0, "layer": 0, "locked": True,
        "style": {"stroke": "transparent", "fill": "transparent", "strokeWidth": 0, "opacity": 1, "dash": "solid", "fontSize": 24, "fontWeight": 400, "fontFamily": "sans-serif", "textAlign": "left"},
        "instanceId": "reaction-instance", "lineageId": "reaction-lineage",
    }]
    assert _validate_generated_presentation(value) is None
    slide["lecture"]["cues"][0]["operation"] = {"type": "delete-document"}
    assert _validate_generated_presentation(value)


def test_slideshow_accepts_separate_spoken_and_caption_text_but_rejects_invalid_overrides():
    value = _presentation("https://media.example/lesson.mp4")
    slide = value["slides"][0]
    slide["notes"] = "H₂O is water."
    slide["lecture"] = {"sentences": [{"id": "water", "text": slide["notes"], "spokenText": "H two O is water.", "captionText": "H₂O, also called water."}], "cues": []}
    assert _validate_generated_presentation(value) is None
    slide["lecture"]["sentences"][0]["spokenText"] = "  "
    assert _validate_generated_presentation(value)
