"""Background import publication, source deletion, readback and upload validation."""

import json
from datetime import timedelta
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from skriptoteket.application.curated_apps.exam_answer_key_enrichment import (
    ExamAnswerKeyEnrichmentJob,
    ExamAnswerKeyEnrichmentJobStatus,
)
from skriptoteket.application.curated_apps.exam_workspace_exports import (
    build_native_examnet_qti_package,
)
from skriptoteket.application.curated_apps.handlers.exam_workspace_document_imports import (
    ImportExamWorkspaceDocumentHandler,
)
from skriptoteket.application.curated_apps.handlers.exam_workspace_documents import (
    GetExamWorkspaceConversionStatusHandler,
)
from skriptoteket.application.curated_apps.handlers.exam_workspace_docx_jobs import (
    ProcessExamWorkspaceDocxJobHandler,
)
from skriptoteket.domain.curated_apps.exam_workspace.native_exam_export_rules import (
    native_export_blockers,
)
from skriptoteket.domain.curated_apps.exam_workspace.shared_body import (
    is_answer_line_chunk,
)
from skriptoteket.domain.errors import DomainError
from skriptoteket.domain.identity.models import User
from skriptoteket.infrastructure.curated_apps.apps.conversion_hub.exam_workspace_docx_chunker import (  # noqa: E501
    PythonDocxExamChunker,
)
from skriptoteket.infrastructure.curated_apps.apps.conversion_hub.examnet_qti_writer import (
    ExamNetQtiPackageWriter,
)
from tests.fixtures.docx_corpus import CORPUS
from tests.fixtures.time_fixtures import FixedClock
from tests.unit.application.curated_apps.handlers.answer_key_enrichment_test_support import (
    InMemoryEnrichmentJobRepository,
    replayed_docx_job_handler,
)
from tests.unit.application.curated_apps.handlers.docx_pipeline_replay import Replay
from tests.unit.application.curated_apps.handlers.test_exam_workspace_documents import (
    _NOW,
    _actor,
    _Env,
    _settings,
)

_QUIZ_EXAM = "chapter_4_poetry_and_lyrics_quiz_med_facit"
_QUIZ = CORPUS / f"{_QUIZ_EXAM}.docx"
# D6+D3: each provider-failure review item below settles at 1 point, so its trailing
# " (1 point)" leaves the body; every other item shows its chunk verbatim.
_STRIPPED_FIRST_LINES = {
    "body:0006": (
        "1. His profound essay about the war impressed the whole class. "
        "What does “profound” mean here?"
    ),
    "body:0009": (
        "2. They live a frugal life in a small house by the lake. What does “frugal” mean here?"
    ),
    "body:0012": (
        "3. A peculiar noise woke her just after midnight. What does “peculiar” mean here?"
    ),
    "body:0015": (
        "4. Everyone else changed their minds, but he stood his ground. "
        "What does “stood his ground” mean here?"
    ),
    "body:0019": (
        "5. “The kitchen smelled of cinnamon and warm bread.” "
        "Which term names the technique that appeals to the reader’s sense of smell?"
    ),
    "body:0022": (
        "6. “Love is a locked room with no windows.” "
        "Which term names the direct equation of two unlike things without using like or as?"
    ),
    "body:0025": (
        "7. In a poem, the person who talks is a tired nurse. The poet is a college student. "
        "Which term names the tired nurse?"
    ),
    "body:0028": (
        "8. Read the stanza: We played all day in the sand (A) / You and I across the land (A) / "
        "The sea at night is wide and deep (B) / We hear it in our sleep (B). "
        "Which term names the arrangement of the same end sounds in the lines?"
    ),
    "body:0032": "Part 2A: contemplation",
    "body:0038": "Part 2A: dignified",
    "body:0044": "Part 2A: enrich",
    "body:0050": "Part 2A: ineffable",
    "body:0056": "Part 2A: inscrutable",
    "body:0062": "Part 2A: oblivion",
    "body:0068": "Part 2A: prejudice",
    "body:0074": "Part 2B: style",
    "body:0080": "Part 2B: stanza",
    "body:0086": "Part 2B: tone",
    "body:0092": "Part 2B: rhythm",
    "body:0098": "Part 2B: theme",
    "body:0104": "Part 2B: symbolism",
    "body:0111": "Part 3, Question 1",
    "body:0117": "Part 3, Question 2",
    "body:0123": "Part 3, Question 3",
    "body:0129": "Part 3, Question 4",
    "body:0135": "Part 3, Question 5",
    "body:0141": "Part 3, Question 6",
    "body:0147": "Part 3, Question 7",
}


class JobEnvironment(_Env):
    jobs: InMemoryEnrichmentJobRepository
    actor: User
    replay: Replay
    importer: ImportExamWorkspaceDocumentHandler
    processor: ProcessExamWorkspaceDocxJobHandler


def environment(*, enabled: bool = True) -> JobEnvironment:
    """The DOCX job over the production pipeline replaying the quiz's live recordings."""
    env = JobEnvironment()
    env.jobs = InMemoryEnrichmentJobRepository()
    env.actor = _actor()
    env.importer = ImportExamWorkspaceDocumentHandler(
        jobs=env.jobs,
        uow=env.store._uow,
        clock=FixedClock(_NOW),
        settings=_settings(),
        id_generator=env.ids,
    )
    env.processor, env.replay = replayed_docx_job_handler(
        enrichment_jobs=env.jobs,
        vault_files=env.vault_files,
        vault_storage=env.vault_storage,
        codec=env.codec,
        exam=_QUIZ_EXAM,
        store=env.store,
        users=AsyncMock(get_by_id=AsyncMock(return_value=env.actor)),
        enabled=enabled,
    )
    return env


async def claim(env: JobEnvironment, content: bytes | None = None) -> ExamAnswerKeyEnrichmentJob:
    status = await env.importer.handle(
        actor=env.actor,
        filename=_QUIZ.name,
        content=content if content is not None else _QUIZ.read_bytes(),
        course_key=None,
    )
    assert status.state == "queued"
    assert env.replay.provider.requests == []
    assert not env.vault_files.files
    queued = env.jobs.jobs[status.job_id]
    running = queued.model_copy(
        update={
            "status": ExamAnswerKeyEnrichmentJobStatus.RUNNING,
            "locked_by": "worker",
            "locked_until": _NOW + timedelta(minutes=10),
        }
    )
    env.jobs.jobs[running.id] = running
    return running


@pytest.mark.asyncio
async def test_recorded_live_quiz_publishes_version_one_and_reports_every_batch_to_progress():
    env = environment()
    running = await claim(env)
    finished = await env.processor.handle(job=running)
    assert finished.status is ExamAnswerKeyEnrichmentJobStatus.SUCCEEDED
    assert finished.source_docx is None
    batches = [i for i in env.replay.provider.request_ids if i.startswith("docx_w")]
    assert len(batches) > 1
    assert env.replay.progress.calls == [
        "outline",
        *["batch_ready"] * len(batches),
        "publish_final",
    ]
    # Formatting events record each item's typography path; nothing else was observed.
    assert [d for d in finished.diagnostics if d["stage"] != "formatting"] == []
    assert finished.diagnostics
    assert running.workspace_lineage_id is not None
    opened = await env.get_handler.handle(actor=env.actor, lineage_id=running.workspace_lineage_id)
    document = opened.document
    indexed = await env.index.get(owner_user_id=env.actor.id, lineage_id=document.document_id)
    assert indexed is not None
    assert indexed.title == document.title
    assert indexed.course_key == (
        None if document.header.course is None else document.header.course.key
    )
    assert indexed.head_vault_file_id == opened.summary.vault_file_id
    assert indexed.saved_at == opened.summary.saved_at
    assert len(env.index.entries) == 1
    status = await GetExamWorkspaceConversionStatusHandler(jobs=env.jobs, index=env.index).handle(
        actor=env.actor, job_id=running.id
    )
    assert status.summary == opened.summary
    assert len(env.replay.progress.finals) == 1
    assert len(document.items) == 28
    assert [item.kind.value for item in document.items] == ["single_choice"] * 21 + ["gap_fill"] * 7
    assert all(item.points is not None for item in document.items)
    assert sum(item.points for item in document.items if item.points is not None) == 28
    assert all(item.review.parse_origin.value == "llm_parsed" for item in document.items)
    assert all(item.answer_key.origin.value == "source_provided" for item in document.items)
    assert native_export_blockers(document) == ()
    package_bytes, report_bytes = build_native_examnet_qti_package(
        document, package_name="poetry", qti_writer=ExamNetQtiPackageWriter()
    )
    assert package_bytes.startswith(b"PK")
    assert json.loads(report_bytes)["package_status"] == "passed"


@pytest.mark.asyncio
async def test_disabled_provider_opens_review_source_and_deletes_docx():
    env = environment(enabled=False)
    running = await claim(env)
    finished = await env.processor.handle(job=running)
    assert finished.status is ExamAnswerKeyEnrichmentJobStatus.SUCCEEDED
    assert finished.source_docx is None
    assert env.replay.provider.requests == []
    assert env.replay.progress.calls == ["publish_final"]
    assert running.workspace_lineage_id is not None
    opened = await env.get_handler.handle(actor=env.actor, lineage_id=running.workspace_lineage_id)
    chunks = PythonDocxExamChunker().chunk(content=_QUIZ.read_bytes()).chunks
    chunk_text = {c.anchor: c.text.strip() for c in chunks if not is_answer_line_chunk(c)}
    items = opened.document.items
    assert [item.source_anchor for item in items] == list(chunk_text)
    assert [item.plain_text_lines()[0] for item in items] == [
        _STRIPPED_FIRST_LINES.get(item.source_anchor or "", chunk_text[item.source_anchor or ""])
        for item in items
    ]
    for item in items:
        first, full = item.plain_text_lines()[0], chunk_text[item.source_anchor or ""]
        if first != full:
            assert item.points == 1
            assert item.import_record is not None
            assert full in item.import_record.original_wording.question_text
    body_lines = [line for item in opened.document.items for line in item.plain_text_lines()]
    assert "Tomt källstycke." not in body_lines
    assert not any(line.strip("_ ") == "" for line in body_lines)
    assert all(item.review.state.value == "review_required" for item in opened.document.items)
    assert opened.notes == (), "item reasons stay on their items (D8)"
    assert {b.reason for b in native_export_blockers(opened.document)} == {
        "unbuilt_question",
        "missing_points",
    }
    codes = {event["code"] for event in finished.diagnostics}
    assert codes == {"ai_disabled", "review_item"}
    answer_line_anchors = {c.anchor for c in chunks if is_answer_line_chunk(c)}
    named_by_review_item: set[str] = set()
    for event in finished.diagnostics:
        anchors = event["anchors"]
        if event["code"] == "review_item" and isinstance(anchors, list):
            named_by_review_item.update(str(anchor) for anchor in anchors)
    assert answer_line_anchors
    assert named_by_review_item.isdisjoint(answer_line_anchors)
    reason = opened.document.items[0].review.reasons[0]
    assert reason == "AI-tolkning är avstängd. Kontrollera källtexten manuellt."


@pytest.mark.asyncio
async def test_invalid_docx_finishes_failed_and_deletes_source():
    env = environment()
    running = await claim(env, b"invalid docx")
    finished = await env.processor.handle(job=running)
    assert finished.status is ExamAnswerKeyEnrichmentJobStatus.FAILED
    assert finished.source_docx is None
    status = await GetExamWorkspaceConversionStatusHandler(jobs=env.jobs, index=env.index).handle(
        actor=env.actor, job_id=running.id
    )
    assert status.error_message and "Word" in status.error_message
    assert env.replay.progress.calls == ["abandon"]
    assert env.replay.provider.requests == []
    assert finished.diagnostics == (
        {
            "stage": "job",
            "code": "domain_error",
            "batch": None,
            "item": None,
            "anchors": [],
            "detail": "VALIDATION_ERROR",
        },
    )


@pytest.mark.asyncio
async def test_exhausted_docx_import_fails_without_reading_the_source():
    env = environment()
    running = await claim(env, b"invalid docx")
    reason = "Konverteringen avbröts. Kontrollera innehållet i provet."

    finished = await env.processor.fail_expired(job=running, reason=reason)

    assert env.jobs.jobs[running.id] == finished
    assert finished.status is ExamAnswerKeyEnrichmentJobStatus.FAILED
    assert finished.last_error == reason
    assert finished.source_docx is None
    assert env.replay.progress.calls == ["abandon"]
    assert env.replay.provider.requests == []


@pytest.mark.asyncio
async def test_status_owner_authorization_and_upload_validation():
    env = environment()
    running = await claim(env)
    status = GetExamWorkspaceConversionStatusHandler(jobs=env.jobs, index=env.index)
    with pytest.raises(DomainError):
        await status.handle(actor=_actor(), job_id=running.id)
    with pytest.raises(DomainError):
        await status.handle(actor=env.actor, job_id=uuid4())
    for filename, content in [("exam.pdf", b"x"), ("exam.docx", b"")]:
        with pytest.raises(DomainError):
            await env.importer.handle(
                actor=env.actor, filename=filename, content=content, course_key=None
            )
