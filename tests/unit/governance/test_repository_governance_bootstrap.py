from __future__ import annotations

import json
import re
import tomllib
from pathlib import Path

import yaml
from repository_governance.routine.bindings import (
    AUXILIARY_BINDINGS,
    ROUTINE_BINDINGS,
    validate_reserved_bindings,
)

ROOT = Path(__file__).resolve().parents[3]


def test_repository_governance_is_not_pinned() -> None:
    project = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    lock = tomllib.loads((ROOT / "pdm.lock").read_text(encoding="utf-8"))

    requirements = [
        *project["project"].get("dependencies", []),
        *(
            item
            for group in project["project"].get("optional-dependencies", {}).values()
            for item in group
        ),
        *(
            item
            for group in project["dependency-groups"].values()
            for item in group
            if isinstance(item, str)
        ),
    ]
    assert not [
        item for item in requirements if item.replace("_", "-").startswith("repository-governance")
    ]
    assert not [item for item in lock["package"] if item["name"] == "repository-governance"]


def test_repository_facts_and_generated_bindings_are_complete() -> None:
    project_path = ROOT / "pyproject.toml"
    project_text = project_path.read_text(encoding="utf-8")
    project = tomllib.loads(project_text)

    facts = project["tool"]["repository-governance"]
    assert facts["schema-version"] == 3
    assert facts["repository"] == "skriptoteket"
    assert facts["owners"] == {"service": ["skriptoteket"]}
    assert facts["hemma"] == {
        "host": "hemma",
        "repository-root": "/home/paunchygent/apps/skriptoteket",
        "forward-environment": [],
        "deploy-lock": ".artifacts/hemma-deploy.lock",
    }
    assert facts["setup"] == {
        "projects": [
            {
                "path": ".",
                "groups": ["default", "monorepo-tools", "dev", "repository-governance-tooling"],
            }
        ],
    }
    assert facts["frontend"] == {
        "workspace-yaml": "frontend/pnpm-workspace.yaml",
        "package-manager-manifest": "frontend/package.json",
        "dependency-manifests": [
            "frontend/package.json",
            "frontend/apps/skriptoteket/package.json",
        ],
        "resource-manifest": (
            "frontend/apps/skriptoteket/src/design-system/huleedu-integrated/manifest.json"
        ),
        "resource-package": (
            "frontend/apps/skriptoteket/src/design-system/huleedu-integrated/package.json"
        ),
        "justified-exceptions": [],
    }
    assert facts["design-system"] == {
        "map": "design-system-map.json",
        "validate-command": ["pdm", "run", "design-system-validate"],
        "palette-scan-roots": ["frontend/apps/skriptoteket/src"],
    }
    quality = facts["quality"]
    assert quality["cohorts"] == [
        {
            "name": "backend-source",
            "kind": "path",
            "path": "src",
            "typecheck": "backend-typecheck",
        },
        {
            "name": "unit-domain",
            "kind": "component-root",
            "root": "tests/unit",
            "test-target": "component",
            "typecheck": "backend-typecheck",
            "test": "backend-test",
        },
        {
            "name": "integration",
            "kind": "path",
            "path": "tests/integration",
            "typecheck": "backend-typecheck",
            "test": "backend-test",
        },
        {
            "name": "frontend",
            "kind": "path",
            "path": "frontend",
            "typecheck": "frontend-typecheck",
            "test": "frontend-test",
        },
    ]
    assert [row["name"] for row in quality["producers"]] == [
        "backend-typecheck",
        "backend-test",
        "frontend-typecheck",
        "frontend-test",
    ]
    assert [row["name"] for row in quality["validators"]] == [
        "docs-validate",
        "skills-validate",
        "handoff-validate",
        "bindings",
    ]
    scripts = project["tool"]["pdm"]["scripts"]
    assert validate_reserved_bindings(project_path) == ()
    for name, command in {**ROUTINE_BINDINGS, **AUXILIARY_BINDINGS}.items():
        assert scripts[name] == command

    assert scripts["dev"] == (
        "uvicorn --app-dir src skriptoteket.web.app:app --reload --host 127.0.0.1 --port 8000"
    )
    assert scripts["fe-build"] == {
        "cmd": "pnpm --filter @skriptoteket/spa build",
        "working_dir": "frontend",
    }
    assert scripts["pytest"] == "python -m scripts.run_pytest_with_native_libs"
    assert scripts["hemma-deploy"] == "bash ./scripts/hemma_deploy_start.sh"
    assert scripts["dev-stack"] == "python -m scripts.dev_stack"


def test_design_system_validation_runs_automatically_on_protected_paths() -> None:
    project = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    assert project["tool"]["pdm"]["scripts"]["design-system-validate"] == {
        "cmd": "repository-governance-frontend-catalog design-system validate --consumer-root .",
        "working_dir": ".",
    }

    config = yaml.safe_load((ROOT / ".pre-commit-config.yaml").read_text(encoding="utf-8"))
    assert "pre-commit" in config["default_install_hook_types"]
    hooks = [hook for repo in config["repos"] for hook in repo["hooks"]]
    hook = next(hook for hook in hooks if hook["id"] == "design-system-validate")
    assert hook["entry"] == "pdm run design-system-validate"
    assert hook["pass_filenames"] is False
    assert hook["stages"] == ["pre-commit"]

    design_map = json.loads((ROOT / "design-system-map.json").read_text(encoding="utf-8"))
    assert design_map["package"] == "huleedu-integrated-frontend-design-system"
    shared_vue = "frontend/apps/skriptoteket/src/components/ui/shared"
    adopted = {export: path for export, path in design_map["exports"].items() if path is not None}
    assert adopted == {
        "tokens": "src/skriptoteket/web/static/css/huleedu-design-tokens.css",
        "tailwind-theme": "frontend/apps/skriptoteket/src/styles/tailwind-theme.css",
        "action-buttons": "frontend/apps/skriptoteket/src/styles/action-buttons.css",
        "skriptoteket-logo-horizontal": "frontend/apps/skriptoteket/public/logo-horizontal.svg",
        "theme-head": "frontend/apps/skriptoteket/src/theme/theme-head.js",
        "theme-preference": "frontend/apps/skriptoteket/src/theme/themePreference.ts",
        "theme-sample-page": "frontend/apps/skriptoteket/src/theme/theme-sample.html",
        "dense-tool-primitives": f"{shared_vue}/denseToolPrimitives.ts",
        "ui-glyphs": f"{shared_vue}/uiGlyphs.ts",
        "vue-barrel": f"{shared_vue}/index.ts",
        "ui-dense-action-button": f"{shared_vue}/components/UiDenseActionButton.vue",
        "ui-dense-icon-button": f"{shared_vue}/components/UiDenseIconButton.vue",
        "ui-dense-status-pill": f"{shared_vue}/components/UiDenseStatusPill.vue",
        "ui-dense-spinner": f"{shared_vue}/components/UiDenseSpinner.vue",
        "ui-feedback-action": f"{shared_vue}/components/UiFeedbackAction.vue",
        "ui-load-failed": f"{shared_vue}/components/UiLoadFailed.vue",
        "ui-loading-line": f"{shared_vue}/components/UiLoadingLine.vue",
        "ui-progress-bar": f"{shared_vue}/components/UiProgressBar.vue",
        "ui-progress-panel": f"{shared_vue}/components/UiProgressPanel.vue",
        "ui-save-status": f"{shared_vue}/components/UiSaveStatus.vue",
        "ui-segmented-toggle": f"{shared_vue}/components/UiSegmentedToggle.vue",
        "system-message": f"{shared_vue}/components/SystemMessage.vue",
        "toast-host": f"{shared_vue}/components/ToastHost.vue",
        "toast-queue": f"{shared_vue}/toastQueue.ts",
        "ui-glyph": f"{shared_vue}/components/UiGlyph.vue",
        "ui-symbol": f"{shared_vue}/components/UiSymbol.vue",
        "ui-theme-selector": f"{shared_vue}/components/UiThemeSelector.vue",
        "ui-theme-sample-page": f"{shared_vue}/components/ThemeSamplePage.vue",
        "ui-theme-sample-top-bars": f"{shared_vue}/components/ThemeSampleTopBars.vue",
        "ui-theme-sample-controls": f"{shared_vue}/components/ThemeSampleControls.vue",
        "ui-theme-sample-dialog": f"{shared_vue}/components/ThemeSampleDialog.vue",
        "ui-theme-sample-workspaces": f"{shared_vue}/components/ThemeSampleWorkspaces.vue",
        "ui-theme-sample-pinball": f"{shared_vue}/components/ThemeSamplePinball.vue",
        "ui-theme-sample-share": f"{shared_vue}/components/ThemeSampleShare.vue",
    }
    mirror = design_map["mirror"]
    assert mirror == "frontend/apps/skriptoteket/src/design-system/huleedu-integrated"
    assert not (ROOT / mirror / "manifest.schema.json").exists()

    pattern = re.compile(hook["files"], re.VERBOSE)
    protected = [
        "design-system-map.json",
        f"{mirror}/manifest.json",
        f"{mirror}/package.json",
        *adopted.values(),
        "pyproject.toml",
        ".pre-commit-config.yaml",
    ]
    for path in protected:
        assert pattern.search(path), path
