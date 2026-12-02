"""Worker-side processor for machine answer-key enrichment jobs.

Purpose:
    Complete one claimed enrichment job by dispatching on ``source_kind``:
    the native exam workspace lane, the content-tags processor, the DOCX
    import processor, or the DigiExam import processor. The workspace lane
    calls the Luna profile once per unkeyed item through the provider door
    and persists the machine-proposed result. The web request never blocks
    on any of this.

    This handler also fail-closes one RUNNING job whose worker lease
    expired, routed to the same source lane.

Relationships:
    Claimed by the execution worker (``workers.exam_answer_key_enrichment``);
    delegates to ``exam_answer_key_enrichment_workspace_lane``,
    ``exam_workspace_content_tags``, ``exam_workspace_digiexam_jobs`` and
    ``exam_workspace_docx_jobs``. The lanes share
    ``exam_answer_key_enrichment_attempts`` (attempt bookkeeping)
    and the per-item attempt orchestration in
    ``exam_answer_key_provider_attempts``; seams live in
    ``protocols.exam_answer_key``.
"""

from __future__ import annotations

from datetime import datetime, timedelta

from skriptoteket.application.curated_apps.exam_answer_key_enrichment import (
    ExamAnswerKeyEnrichmentJob,
    ExamAnswerKeySourceKind,
)
from skriptoteket.application.curated_apps.handlers.exam_answer_key_enrichment_attempts import (
    AnswerKeyAttemptLedger,
)
from skriptoteket.application.curated_apps.handlers.exam_answer_key_enrichment_workspace_lane import (  # noqa: E501
    ExamAnswerKeyEnrichmentWorkspaceLane,
)
from skriptoteket.application.curated_apps.handlers.exam_answer_key_provider_attempts import (
    AnswerKeyProviderAttemptRunner,
)
from skriptoteket.application.curated_apps.handlers.exam_workspace_content_tags import (
    ProcessExamContentSuggestionsHandler,
)
from skriptoteket.application.curated_apps.handlers.exam_workspace_digiexam_jobs import (
    ProcessExamWorkspaceDigiExamJobHandler,
)
from skriptoteket.application.curated_apps.handlers.exam_workspace_docx_jobs import (
    ProcessExamWorkspaceDocxJobHandler,
)
from skriptoteket.domain.curated_apps.exam_conversion.digiexam_answer_key_llm_contracts import (
    StructuredLLMProviderProfile,
)
from skriptoteket.protocols.clock import ClockProtocol
from skriptoteket.protocols.exam_answer_key import (
    AnswerKeyStructuredProviderProtocol,
    ExamAnswerKeyEnrichmentJobRepositoryProtocol,
)
from skriptoteket.protocols.identity import UserRepositoryProtocol
from skriptoteket.protocols.uow import UnitOfWorkProtocol


class ProcessExamAnswerKeyEnrichmentJobHandler:
    """Process one claimed machine answer-key enrichment job to completion."""

    def __init__(
        self,
        *,
        enrichment_jobs: ExamAnswerKeyEnrichmentJobRepositoryProtocol,
        provider: AnswerKeyStructuredProviderProtocol,
        users: UserRepositoryProtocol,
        answer_key_profile: StructuredLLMProviderProfile,
        uow: UnitOfWorkProtocol,
        clock: ClockProtocol,
        docx_handler: ProcessExamWorkspaceDocxJobHandler,
        digiexam_handler: ProcessExamWorkspaceDigiExamJobHandler,
        content_tags_handler: ProcessExamContentSuggestionsHandler,
    ) -> None:
        self._enrichment_jobs = enrichment_jobs
        self._uow = uow
        self._docx_handler = docx_handler
        self._digiexam_handler = digiexam_handler
        self._content_tags_handler = content_tags_handler
        attempts = AnswerKeyProviderAttemptRunner(provider=provider)
        ledger = AnswerKeyAttemptLedger(
            enrichment_jobs=enrichment_jobs,
            attempts=attempts,
            uow=uow,
            clock=clock,
        )
        self._workspace_lane = ExamAnswerKeyEnrichmentWorkspaceLane(
            enrichment_jobs=enrichment_jobs,
            users=users,
            profile=answer_key_profile,
            uow=uow,
            clock=clock,
            ledger=ledger,
        )

    async def handle(self, *, job: ExamAnswerKeyEnrichmentJob) -> ExamAnswerKeyEnrichmentJob:
        """Run one claimed enrichment job to a terminal status."""

        match job.source_kind:
            case ExamAnswerKeySourceKind.CONTENT_TAGS:
                return await self._content_tags_handler.handle(job=job)
            case ExamAnswerKeySourceKind.DIGIEXAM_IMPORT:
                return await self._digiexam_handler.handle(job=job)
            case ExamAnswerKeySourceKind.DOCX_IMPORT:
                return await self._docx_handler.handle(job=job)
            case ExamAnswerKeySourceKind.WORKSPACE:
                return await self._workspace_lane.handle(job=job)
        raise ValueError(f"Unsupported enrichment source kind: {job.source_kind!r}")

    async def fail_next_expired(
        self,
        *,
        worker_id: str,
        now: datetime,
        lease_ttl: timedelta,
        source_kind: ExamAnswerKeySourceKind | None = None,
    ) -> ExamAnswerKeyEnrichmentJob | None:
        """Fail-close or retry one RUNNING job whose worker lease expired.

        An expired import below the cap retries on its own lane and spends
        one attempt. An import at the cap fails without running again.
        Workspace and content-tags jobs fail without retrying.
        """

        async with self._uow:
            claim = await self._enrichment_jobs.claim_next_expired(
                worker_id=worker_id,
                now=now,
                lease_ttl=lease_ttl,
                source_kind=source_kind,
            )
            if claim is None:
                return None
            job = claim.job
            import_retry_exhausted = claim.import_retry_exhausted
        match job.source_kind:
            case ExamAnswerKeySourceKind.CONTENT_TAGS:
                return await self._content_tags_handler.fail(
                    job=job, last_error="enrichment_worker_lease_expired"
                )
            case ExamAnswerKeySourceKind.DIGIEXAM_IMPORT:
                if import_retry_exhausted:
                    return await self._digiexam_handler.handle(
                        job=job,
                        fallback_reason=(
                            "Importen avbröts. Försök importera DigiExam-exporten igen."
                        ),
                    )
                return await self._digiexam_handler.handle(job=job)
            case ExamAnswerKeySourceKind.DOCX_IMPORT:
                reason = "Konverteringen avbröts. Kontrollera innehållet i provet."
                if import_retry_exhausted:
                    return await self._docx_handler.fail_expired(job=job, reason=reason)
                return await self._docx_handler.handle(job=job, fallback_reason=reason)
            case ExamAnswerKeySourceKind.WORKSPACE:
                return await self._workspace_lane.fail(
                    job=job, last_error="enrichment_worker_lease_expired"
                )
        raise ValueError(f"Unsupported enrichment source kind: {job.source_kind!r}")
