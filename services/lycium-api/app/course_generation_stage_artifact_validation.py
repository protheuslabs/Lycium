from __future__ import annotations

import re
import json
import math
from urllib.parse import parse_qs, urlparse
from typing import Any
from app.course_agent_staged_support import _validate_generated_assessment_document
from app.course_generation_stage_support import (
    _items,
)


def _valid_particle_document(value: Any) -> bool:
    if not isinstance(value, dict) or value.get("version") != 1 or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._:-]{0,79}", str(value.get("id", ""))) or not isinstance(value.get("title"), str) or not value["title"].strip() or len(value["title"]) > 160 or not isinstance(value.get("description"), str) or len(value["description"]) > 2000 or not isinstance(value.get("seed"), str) or not value["seed"].strip() or len(value["seed"]) > 80:
        return False
    container, populations = value.get("container"), value.get("populations")
    if not isinstance(container, dict) or not all(isinstance(container.get(key), (int, float)) and not isinstance(container.get(key), bool) and math.isfinite(container[key]) for key in ("width", "height")) or not 360 <= container["width"] <= 1200 or not 320 <= container["height"] <= 900 or not isinstance(populations, list) or not 1 <= len(populations) <= 8:
        return False
    ids: set[str] = set(); total = 0; occupied = 0.0
    for group in populations:
        if not isinstance(group, dict) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._:-]{0,79}", str(group.get("id", ""))) or group["id"] in ids or not isinstance(group.get("name"), str) or not group["name"].strip() or len(group["name"]) > 50 or not isinstance(group.get("color"), str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", group["color"]) or type(group.get("count")) is not int or not 1 <= group["count"] <= 300 or not isinstance(group.get("radius"), (int, float)) or isinstance(group.get("radius"), bool) or not math.isfinite(group["radius"]) or not 2 <= group["radius"] <= 14 or not isinstance(group.get("mass"), (int, float)) or isinstance(group.get("mass"), bool) or not math.isfinite(group["mass"]) or not 0.01 <= group["mass"] <= 1000 or not isinstance(group.get("temperature"), (int, float)) or isinstance(group.get("temperature"), bool) or not math.isfinite(group["temperature"]) or not 0 <= group["temperature"] <= 50 or group.get("placement") not in ("random", "left", "right"):
            return False
        ids.add(group["id"]); total += group["count"]; occupied += group["count"] * math.pi * group["radius"] ** 2
    divider, simulation, display, playback = value.get("divider"), value.get("simulation"), value.get("display"), value.get("playback")
    if total > 300 or occupied / (container["width"] * container["height"]) > .24 or not isinstance(divider, dict) or type(divider.get("enabled")) is not bool or not isinstance(divider.get("x"), (int, float)) or isinstance(divider.get("x"), bool) or not 100 <= divider["x"] <= container["width"]-100 or not isinstance(divider.get("gap"), (int, float)) or isinstance(divider.get("gap"), bool) or not 0 <= divider["gap"] <= container["height"]*.8 or not isinstance(simulation, dict) or not isinstance(simulation.get("timeStep"), (int, float)) or isinstance(simulation.get("timeStep"), bool) or not 1/1000 <= simulation["timeStep"] <= 1/30 or not isinstance(display, dict) or any(type(display.get(key)) is not bool for key in ("showMeasurements", "showVelocityVectors", "showTrails")) or not isinstance(playback, dict) or not isinstance(playback.get("speed"), (int, float)) or isinstance(playback.get("speed"), bool) or not .25 <= playback["speed"] <= 4:
        return False
    particles = value.get("initialParticles")
    if particles is not None:
        if not isinstance(particles, list) or len(particles) != total: return False
        counts: dict[str, int] = {}; particle_ids: set[str] = set(); radius = {group["id"]:group["radius"] for group in populations}
        for particle in particles:
            if not isinstance(particle, dict) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._:-]{0,79}", str(particle.get("id", ""))) or particle["id"] in particle_ids or particle.get("populationId") not in ids or any(not isinstance(particle.get(key), (int,float)) or isinstance(particle.get(key),bool) or not math.isfinite(particle[key]) for key in ("x","y","vx","vy")) or particle["x"] < radius[particle["populationId"]] or particle["x"] > container["width"]-radius[particle["populationId"]] or particle["y"] < radius[particle["populationId"]] or particle["y"] > container["height"]-radius[particle["populationId"]] or abs(particle["vx"]) > 40 or abs(particle["vy"]) > 40: return False
            particle_ids.add(particle["id"]); counts[particle["populationId"]]=counts.get(particle["populationId"],0)+1
        if any(counts.get(group["id"]) != group["count"] for group in populations): return False
        for index, first in enumerate(particles):
            for second in particles[index+1:]:
                if math.hypot(first["x"]-second["x"],first["y"]-second["y"]) < radius[first["populationId"]]+radius[second["populationId"]]-1e-7: return False
    return True


def _valid_particle_command(value: Any) -> bool:
    if not isinstance(value, dict) or not isinstance(value.get("type"), str): return False
    kind=value["type"]
    if kind in ("play","pause","reset"): return set(value)=={"type"}
    if kind=="advance": return set(value)=={"type","steps"} and type(value.get("steps")) is int and 0 <= value["steps"] <= 100_000
    if kind=="set-divider": return set(value)=={"type","enabled"} and type(value.get("enabled")) is bool
    if kind=="set-temperature": return set(value) <= {"type","temperature","populationId"} and isinstance(value.get("temperature"),(int,float)) and not isinstance(value.get("temperature"),bool) and math.isfinite(value["temperature"]) and 0 <= value["temperature"] <= 50 and ("populationId" not in value or isinstance(value["populationId"],str))
    if kind in ("set-measurements","set-velocity-vectors"): return set(value)=={"type","visible"} and type(value.get("visible")) is bool
    return False


def _validate_generated_presentation(value: Any) -> str | None:
    """Bound and validate the persisted Slideshow snapshot shape and native app allowlist."""
    if not isinstance(value, dict):
        return "Generated Slideshow snapshot must be a document object."
    try:
        if len(json.dumps(value, ensure_ascii=False).encode("utf-8")) > 2_000_000:
            return "Generated Slideshow snapshot exceeds the 2 MB course artifact limit."
    except (TypeError, ValueError):
        return "Generated Slideshow snapshot is not JSON serializable."
    if value.get("version") != 1 or not isinstance(value.get("id"), str) or not isinstance(value.get("title"), str) or len(value["title"]) > 200:
        return "Generated Slideshow snapshot has an unsupported version or title."
    if value.get("theme") not in ("scientific-blue", "midnight", "paper"):
        return "Generated Slideshow snapshot uses an unsupported theme."
    slides, assets = value.get("slides"), value.get("assets")
    association = value.get("courseAssociation") or {"courseId": "", "lessonId": "", "resourceIds": []}
    if not isinstance(slides, list) or not 1 <= len(slides) <= 500 or not isinstance(assets, list) or len(assets) > 250:
        return "Generated Slideshow snapshot must contain 1–500 slides and at most 250 assets."
    asset_ids: set[str] = set()
    for asset in assets:
        if not isinstance(asset, dict) or not isinstance(asset.get("id"), str) or asset["id"] in asset_ids or not isinstance(asset.get("mimeType"), str) or not isinstance(asset.get("dataUrl"), str) or len(asset["dataUrl"]) > 1_500_000 or not isinstance(asset.get("width"), (int, float)) or not isinstance(asset.get("height"), (int, float)) or asset["width"] <= 0 or asset["height"] <= 0:
            return "Generated Slideshow snapshot contains an invalid or duplicate asset."
        asset_ids.add(asset["id"])
    if not isinstance(association, dict) or not isinstance(association.get("resourceIds"), list):
        return "Generated Slideshow snapshot is missing its course association metadata."
    if any(not isinstance(association.get(key), str) for key in ("courseId", "lessonId")) or any(not isinstance(item, str) for item in association["resourceIds"]):
        return "Generated Slideshow snapshot has invalid course association identifiers."
    slide_ids: set[str] = set()
    object_ids: set[str] = set()
    instance_ids: set[str] = set()
    supported_objects = {"stroke", "line", "arrow", "rectangle", "ellipse", "text", "equation", "image", "instrument", "slide-instrument", "slide-application", "slide-video"}
    supported_layouts = {"title", "title-content", "two-column", "blank"}
    for slide in slides:
        if not isinstance(slide, dict) or not isinstance(slide.get("id"), str) or slide["id"] in slide_ids or not isinstance(slide.get("title"), str) or len(slide["title"]) > 300 or not isinstance(slide.get("background"), str) or not re.fullmatch(r"(?:#[\da-fA-F]{3,8}|transparent|none|[a-zA-Z]{1,20}|rgba?\([\d.,%\s]+\))", slide["background"]) or not isinstance(slide.get("notes"), str) or len(slide["notes"]) > 100_000 or not isinstance(slide.get("learningObjectives"), list) or len(slide["learningObjectives"]) > 100 or any(not isinstance(item, str) or len(item) > 500 for item in slide["learningObjectives"]) or not isinstance(slide.get("layout"), str) or slide.get("layout") not in supported_layouts or not isinstance(slide.get("objects"), list) or len(slide["objects"]) > 2_000:
            return "Generated Slideshow snapshot contains an invalid or duplicate slide."
        slide_ids.add(slide["id"])
        if sum(isinstance(obj, dict) and obj.get("type") == "slide-video" for obj in slide["objects"]) > 1:
            return "A Slideshow slide can contain only one playback-driving video."
        lecture = slide.get("lecture")
        sentence_ids: set[str] = set()
        if lecture is not None:
            if not isinstance(lecture, dict) or not isinstance(lecture.get("sentences"), list) or not isinstance(lecture.get("cues"), list) or len(lecture["sentences"]) > 500 or len(lecture["cues"]) > 500:
                return "Generated Slideshow snapshot contains an invalid lecture scene."
            script_parts: list[str] = []
            for sentence in lecture["sentences"]:
                if not isinstance(sentence, dict) or not isinstance(sentence.get("id"), str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._:-]{0,119}", sentence["id"]) or sentence["id"] in sentence_ids or not isinstance(sentence.get("text"), str) or not sentence["text"].strip() or len(sentence["text"]) > 20_000 or ("spokenText" in sentence and (not isinstance(sentence["spokenText"], str) or not sentence["spokenText"].strip() or len(sentence["spokenText"]) > 20_000)) or ("captionText" in sentence and (not isinstance(sentence["captionText"], str) or not sentence["captionText"].strip() or len(sentence["captionText"]) > 20_000)):
                    return "Generated Slideshow snapshot contains an invalid or duplicate lecture sentence."
                sentence_ids.add(sentence["id"])
                script_parts.append(sentence["text"])
            if sentence_ids and "".join(script_parts) != slide["notes"]:
                return "Structured lecture sentences must concatenate exactly to slide notes."
            application_lineages = {
                obj.get("lineageId"): obj for obj in slide["objects"]
                if isinstance(obj, dict) and obj.get("type") == "slide-application"
            }
            seen_cues: set[tuple[str, str]] = set()
            for cue in lecture["cues"]:
                if not isinstance(cue, dict) or cue.get("sentenceId") not in sentence_ids or not isinstance(cue.get("targetLineageId"), str) or cue["targetLineageId"] not in application_lineages or (("state" in cue) == ("operation" in cue)):
                    return "Generated Slideshow snapshot contains a lecture cue with an unknown sentence or application."
                identity = (cue["sentenceId"], cue["targetLineageId"])
                if identity in seen_cues:
                    return "A lecture scene cannot target the same application twice at one sentence."
                seen_cues.add(identity)
                app = application_lineages[cue["targetLineageId"]]
                if app.get("interactionMode") != "readonly" or not isinstance(app.get("permissions"), dict) or app["permissions"].get("allowInteraction") is not False:
                    return "Cue-driven demonstration applications must remain read-only."
                if "operation" in cue:
                    operation=cue["operation"]
                    if not ((app.get("applicationId") == "reaction-studio" and operation == {"type": "play-reaction"}) or (app.get("applicationId") == "particle-studio" and isinstance(operation,dict) and set(operation)=={"type","command"} and operation.get("type")=="particle" and _valid_particle_command(operation.get("command")))):
                        return "Lecture cue uses an unsupported operation or target."
                    continue
                if not isinstance(cue.get("state"), dict):
                    return "Lecture cue state must be an object."
                state_key = {"atom-studio": "atomDocument", "blackboard": "blackboardDocument", "molecule-studio": "moleculeDocument", "reaction-studio": "reactionDocument", "particle-studio":"particleDocument"}.get(app.get("applicationId"))
                state = cue["state"]
                if not state_key or set(state) != {state_key} or len(json.dumps(state, ensure_ascii=False)) > 24_000:
                    return "Lecture cues may only replace a supported application's validated document."
                native_document = state[state_key]
                if state_key == "atomDocument":
                    if not isinstance(native_document, dict) or native_document.get("version") != 1 or any(type(native_document.get(key)) is not int or native_document[key] < 0 for key in ("protons", "neutrons", "electrons")) or not isinstance(native_document.get("orbitals"), list) or native_document.get("orbitalSource") not in ("generated", "manual"):
                        return "Lecture cue contains an invalid atom-studio document."
                elif state_key == "moleculeDocument":
                    atoms = native_document.get("atoms") if isinstance(native_document, dict) else None
                    bonds = native_document.get("bonds") if isinstance(native_document, dict) else None
                    if not isinstance(native_document, dict) or native_document.get("version") != 1 or not isinstance(atoms, list) or len(atoms) > 500 or not isinstance(bonds, list) or len(bonds) > 1000:
                        return "Lecture cue contains an invalid molecule-studio document."
                    atom_ids: set[str] = set()
                    for atom in atoms:
                        if not isinstance(atom, dict) or not isinstance(atom.get("id"), str) or atom["id"] in atom_ids or not re.fullmatch(r"[A-Z][a-z]?", str(atom.get("element", ""))) or type(atom.get("formalCharge")) is not int or type(atom.get("lonePairs")) is not int or not 0 <= atom["lonePairs"] <= 4 or any(not isinstance(atom.get(key), (int, float)) or isinstance(atom.get(key), bool) or not math.isfinite(atom[key]) for key in ("x", "y")):
                            return "Lecture cue contains an invalid molecule-studio atom."
                        atom_ids.add(atom["id"])
                    bond_ids: set[str] = set()
                    for bond in bonds:
                        if not isinstance(bond, dict) or not isinstance(bond.get("id"), str) or bond["id"] in bond_ids or bond.get("source") not in atom_ids or bond.get("target") not in atom_ids or bond.get("source") == bond.get("target") or bond.get("order") not in (1, 2, 3):
                            return "Lecture cue contains an invalid molecule-studio bond."
                        bond_ids.add(bond["id"])
                elif state_key == "reactionDocument":
                    if not isinstance(native_document, dict) or native_document.get("version") != 1 or not isinstance(native_document.get("reactants"), list) or not isinstance(native_document.get("products"), list) or len(native_document["reactants"]) + len(native_document["products"]) > 40 or not isinstance(native_document.get("particleQuantities"), dict) or not isinstance(native_document.get("quantityInputs"), list):
                        return "Lecture cue contains an invalid reaction-studio document."
                elif state_key == "particleDocument":
                    if not _valid_particle_document(native_document): return "Lecture cue contains an invalid particle-studio document."
                elif not isinstance(native_document, dict) or native_document.get("version") != 1 or not isinstance(native_document.get("objects"), list) or len(native_document["objects"]) > 2000:
                    return "Lecture cue contains an invalid blackboard document."
        for obj in slide["objects"]:
            if not isinstance(obj, dict) or not isinstance(obj.get("type"), str) or obj.get("type") not in supported_objects or not isinstance(obj.get("id"), str) or obj["id"] in object_ids or not isinstance(obj.get("instanceId"), str) or obj["instanceId"] in instance_ids or not isinstance(obj.get("lineageId"), str) or not isinstance(obj.get("style"), dict):
                return "Generated Slideshow snapshot contains an invalid or duplicate object."
            object_ids.add(obj["id"])
            instance_ids.add(obj["instanceId"])
            if not all(isinstance(obj.get(key), (int, float)) and math.isfinite(obj[key]) for key in ("x", "y", "width", "height", "rotation", "layer")) or obj["width"] < 0 or obj["height"] < 0:
                return "Generated Slideshow snapshot contains invalid object geometry."
            style = obj["style"]
            if not isinstance(style.get("stroke"), str) or not isinstance(style.get("fill"), str) or not all(isinstance(style.get(key), (int, float)) and math.isfinite(style[key]) for key in ("strokeWidth", "fontSize", "opacity")) or style["strokeWidth"] < 0 or not 1 <= style["fontSize"] <= 512 or not 0 <= style["opacity"] <= 1 or style.get("fontFamily") not in ("sans-serif", "serif") or style.get("textAlign") not in ("left", "center", "right") or style.get("dash") not in ("solid", "dashed") or style.get("fontWeight") not in (400, 600, 700):
                return "Generated Slideshow snapshot contains invalid object styling."
            if any(not re.fullmatch(r"(?:#[\da-fA-F]{3,8}|transparent|none|[a-zA-Z]{1,20}|rgba?\([\d.,%\s]+\))", style[key]) for key in ("stroke", "fill")):
                return "Generated Slideshow snapshot contains an invalid color value."
            if obj["type"] == "text" and (not isinstance(obj.get("text"), str) or len(obj["text"]) > 100_000):
                return "Generated Slideshow snapshot contains invalid text."
            if obj["type"] == "equation" and (not isinstance(obj.get("latex"), str) or len(obj["latex"]) > 20_000):
                return "Generated Slideshow snapshot contains an invalid equation."
            if obj["type"] in {"stroke", "line", "arrow"}:
                points = obj.get("points")
                if not isinstance(points, list) or len(points) < 2 or any(not isinstance(point, dict) or not all(isinstance(point.get(key), (int, float)) and math.isfinite(point[key]) for key in ("x", "y")) for point in points):
                    return "Generated Slideshow snapshot contains invalid drawing points."
            if obj["type"] in {"image", "instrument"} and obj.get("assetId") not in asset_ids:
                return "Generated Slideshow snapshot refers to a missing visual asset."
            if obj["type"] == "slide-instrument" and (obj.get("sourceTool") not in ("periodic-table", "blackboard") or obj.get("assetId") not in asset_ids):
                return "Generated Slideshow snapshot contains an invalid static instrument object."
            if obj["type"] == "slide-application":
                if obj.get("applicationId") not in ("periodic-table", "atom-studio", "molecule-studio", "reaction-studio", "blackboard", "particle-studio") or not isinstance(obj.get("config"), dict) or len(json.dumps(obj["config"], ensure_ascii=False)) > 24_000 or obj.get("interactionMode") not in ("interactive", "readonly"):
                    return "Generated Slideshow snapshot contains an unsupported embedded application."
                permissions = obj.get("permissions")
                if not isinstance(permissions, dict) or type(permissions.get("allowInteraction")) is not bool or type(permissions.get("allowAssistance")) is not bool:
                    return "Generated Slideshow application must provide boolean permissions."
                config = obj["config"]
                allowed_config = {"selectedSymbols", "initialTab"} if obj["applicationId"] == "periodic-table" else {"atomDocument", "atomMode"} if obj["applicationId"] == "atom-studio" else {"moleculeDocument"} if obj["applicationId"] == "molecule-studio" else {"reactionDocument"} if obj["applicationId"] == "reaction-studio" else {"blackboardDocument"} if obj["applicationId"] == "blackboard" else {"particleDocument","particleSequence","applicationLayout"}
                if set(config) - allowed_config:
                    return "Generated Slideshow application contains unsupported configuration fields."
                if obj["applicationId"] == "periodic-table":
                    symbols = config.get("selectedSymbols", [])
                    if not isinstance(symbols, list) or len(symbols) > 3 or any(not isinstance(symbol, str) or not re.fullmatch(r"[A-Z][a-z]?", symbol) for symbol in symbols) or config.get("initialTab", "properties") not in ("properties", "electrons", "trends", "compare"):
                        return "Generated Slideshow Periodic Table configuration is invalid."
                elif obj["applicationId"] == "atom-studio":
                    if config.get("atomMode", "guided") not in ("guided", "independent", "assessment"):
                        return "Generated Slideshow Atom Studio mode is invalid."
                    atom = config.get("atomDocument")
                    if atom is not None and (not isinstance(atom, dict) or atom.get("version") != 1 or not all(isinstance(atom.get(key), int) and not isinstance(atom.get(key), bool) and atom[key] >= 0 for key in ("protons", "neutrons", "electrons")) or not isinstance(atom.get("orbitals"), list) or atom.get("orbitalSource") not in ("generated", "manual")):
                        return "Generated Slideshow Atom Studio document is invalid."
                elif obj["applicationId"] == "molecule-studio":
                    molecule = config.get("moleculeDocument")
                    if not isinstance(molecule, dict) or molecule.get("version") != 1 or not isinstance(molecule.get("atoms"), list) or not isinstance(molecule.get("bonds"), list):
                        return "Generated Slideshow Molecule Studio document is invalid."
                elif obj["applicationId"] == "reaction-studio":
                    reaction = config.get("reactionDocument")
                    if not isinstance(reaction, dict) or reaction.get("version") != 1 or not isinstance(reaction.get("reactants"), list) or not isinstance(reaction.get("products"), list) or not 1 <= len(reaction["reactants"]) + len(reaction["products"]) <= 40 or not isinstance(reaction.get("particleQuantities"), dict) or len(reaction["particleQuantities"]) > 40 or not isinstance(reaction.get("quantityInputs"), list) or len(reaction["quantityInputs"]) > 80:
                        return "Generated Slideshow Reaction Studio document is invalid."
                    species_ids: set[str] = set()
                    for species in reaction["reactants"] + reaction["products"]:
                        if not isinstance(species, dict) or not isinstance(species.get("id"), str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._:-]{0,119}", species["id"]) or species["id"] in species_ids or not isinstance(species.get("formula"), str) or not re.fullmatch(r"[A-Za-z0-9()·.+-]{1,80}", species["formula"]) or type(species.get("coefficient")) is not int or not 1 <= species["coefficient"] <= 9999 or type(species.get("charge")) is not int or not -8 <= species["charge"] <= 8 or species.get("phase") not in ("solid", "liquid", "gas", "aqueous", "unspecified"):
                            return "Generated Slideshow Reaction Studio contains an invalid species."
                        species_ids.add(species["id"])
                elif obj["applicationId"] == "blackboard":
                    board = config.get("blackboardDocument")
                    if not isinstance(board, dict) or board.get("version") != 1 or not isinstance(board.get("objects"), list):
                        return "Generated Slideshow Blackboard document is invalid."
                else:
                    if not _valid_particle_document(config.get("particleDocument")) or ("particleSequence" in config and (not isinstance(config["particleSequence"],list) or len(config["particleSequence"])>120 or any(not _valid_particle_command(command) for command in config["particleSequence"]))):
                        return "Generated Slideshow Particle Studio configuration is invalid."
            if obj["type"] == "slide-video":
                ref=obj.get("videoReference")
                parsed = urlparse(ref.get("url", "")) if isinstance(ref, dict) and isinstance(ref.get("url"), str) else None
                host = (parsed.hostname or "").lower().removeprefix("www.") if parsed else ""
                path_parts = parsed.path.strip("/").split("/") if parsed else []
                youtube_id = parse_qs(parsed.query).get("v", [""])[0] if parsed and host in ("youtube.com", "m.youtube.com") and parsed.path == "/watch" else (path_parts[0] if host == "youtu.be" and len(path_parts)==1 else path_parts[1] if host in ("youtube.com", "m.youtube.com") and len(path_parts)==2 and path_parts[0] in ("embed", "shorts") else "")
                youtube = host in ("youtube.com", "m.youtube.com", "youtu.be") and bool(re.fullmatch(r"[\w-]{11}", youtube_id or ""))
                direct = bool(parsed and parsed.scheme == "https" and re.search(r"\.(?:mp4|webm|ogg|ogv|mov|m4v)$", parsed.path, re.I))
                if not isinstance(ref,dict) or not isinstance(ref.get("url"),str) or not parsed or parsed.scheme != "https" or not (youtube or direct) or len(ref["url"])>2048 or not isinstance(ref.get("title"),str) or len(ref["title"])>300 or ref.get("mode") not in ("full","position","excerpt"):
                    return "Generated Slideshow video reference is invalid."
                start=ref.get("startSeconds",0); end=ref.get("endSeconds")
                if isinstance(start,bool) or not isinstance(start,(int,float)) or not math.isfinite(start) or start<0 or start>86_400 or (end is not None and (isinstance(end,bool) or not isinstance(end,(int,float)) or not math.isfinite(end) or end>86_400)) or (ref.get("mode")=="excerpt" and (isinstance(end,bool) or not isinstance(end,(int,float)) or not math.isfinite(end) or end<=start)):
                    return "Generated Slideshow video clip bounds are invalid."
                transcript=ref.get("transcript")
                if transcript is not None and (not isinstance(transcript,str) or len(transcript)>100_000):
                    return "Generated Slideshow video transcript is invalid."
                transcript_url=ref.get("transcriptUrl")
                if transcript_url is not None:
                    parsed_transcript=urlparse(transcript_url) if isinstance(transcript_url,str) else None
                    if not parsed_transcript or parsed_transcript.scheme!="https" or not parsed_transcript.netloc or len(transcript_url)>2048:
                        return "Generated Slideshow video transcript URL must use HTTPS."
                tracks=ref.get("captionTracks",[])
                if not isinstance(tracks,list) or len(tracks)>20:
                    return "Generated Slideshow video caption tracks are invalid."
                for track in tracks:
                    parsed_track=urlparse(track.get("src", "")) if isinstance(track,dict) and isinstance(track.get("src"),str) else None
                    if not isinstance(track,dict) or not parsed_track or parsed_track.scheme!="https" or not parsed_track.netloc or not re.search(r"\.vtt(?:$|[?#])",track["src"],re.I) or len(track["src"])>2048 or not isinstance(track.get("label"),str) or not track["label"].strip() or len(track["label"])>100 or not isinstance(track.get("language"),str) or not re.fullmatch(r"[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*",track["language"]) or ("default" in track and not isinstance(track["default"],bool)):
                        return "Generated Slideshow video caption track is invalid."
                chapters=ref.get("chapters",[])
                if not isinstance(chapters,list) or len(chapters)>200:
                    return "Generated Slideshow video chapters are invalid."
                previous=-1
                for chapter in chapters:
                    position=chapter.get("startSeconds") if isinstance(chapter,dict) else None
                    if not isinstance(position,(int,float)) or isinstance(position,bool) or not math.isfinite(position) or position<start or position>86_400 or (isinstance(end,(int,float)) and position>=end) or position<=previous or not isinstance(chapter.get("title"),str) or not chapter["title"].strip() or len(chapter["title"])>200:
                        return "Generated Slideshow video chapter metadata is invalid."
                    previous=position
    return None


def _artifact_only_section_error(section: dict[str, Any], *, expected_type: str, expected_page: str) -> str | None:
    blocks = _items(section.get("content"))
    if len(blocks) != 1 or blocks[0].get("type") != expected_type:
        return f"New course sections must contain exactly one {expected_type} artifact and no loose learner-facing blocks."
    block = blocks[0]
    if section.get("pageType") != expected_page:
        return f"{expected_type} artifacts require pageType {expected_page}."
    if expected_type == "slideshow":
        if section.get("sectionType") != "lecture":
            return "New Slideshow sections must use sectionType lecture."
        snapshot = block.get("presentationDocument")
        if isinstance(snapshot, dict):
            return _validate_generated_presentation(snapshot)
        if not isinstance(block.get("presentationRef"), str) or not block.get("presentationRef") or type(block.get("presentationVersion")) is not int or block["presentationVersion"] < 1:
            return "Slideshow artifact requires a document snapshot or a versioned artifact reference."
    else:
        if section.get("sectionType") not in {"assignment", "assessment"}:
            return "New Assessment sections must use sectionType assignment or assessment."
        snapshot = block.get("assessmentDocument")
        if isinstance(snapshot, dict):
            error = _validate_generated_assessment_document(snapshot)
            if error:
                return error
            if section.get("sectionType") == "assessment" and (snapshot.get("grading") != "graded" or not any(isinstance(task, dict) and task.get("type") in {"quiz", "generated", "multipart", "atom"} for task in snapshot.get("tasks", []))):
                return "Assessment experiences require an evaluative artifact with implemented scoring; use Assignment for practice or ungraded work."
        elif not isinstance(block.get("assessmentRef"), str) or not block.get("assessmentRef") or type(block.get("assessmentVersion")) is not int or block["assessmentVersion"] < 1:
            return "Assessment artifact requires a document snapshot or a versioned artifact reference."
    return None
