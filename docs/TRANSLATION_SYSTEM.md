# 🌐 AI Translation System Documentation

## Overview

This project includes an AI-powered translation script that translates English content to French using Mistral AI's Codestral model. The system is designed for technical content with specialized terminology and maintains high translation quality through context-aware prompts and metadata tracking.

Automatic translation in GitHub Actions is disabled. A Mistral `402 Payment Required` response was failing the production deploy. Run `pnpm translate` locally when a French version needs updating.

## Architecture

### Hybrid Folder Structure
- **English content** (source): `content/articles/`, `content/projects/`
- **French translations**: `content/articles/fr/`, `content/projects/fr/`
- **Separate collections**: `articles`, `projects`, `articles-fr`, `projects-fr`

### Key Components

1. **Translation Script** (`scripts/translate-content.ts`)
   - Full-file translation with content change detection
   - Translation status tracking and metadata management
   - Rate limiting and error handling for API calls
   - CLI interface with multiple commands

2. **Translation Context** (`scripts/translation-context.json`)
   - Technical glossary for consistent terminology
   - Domain-specific context for AI prompts
   - Translation rules and preservation lists

3. **Content Configuration** (`content.config.ts`)
   - Schema definitions with translation metadata
   - Draft support for review workflow
   - Separate collections for each language

4. **CI** (`.github/workflows/build-deploy.yml`)
   - Builds and deploys only
   - Does not call the translation script

## Features

### ✅ Translation Quality
- **Technical accuracy**: Specialized prompts with domain context
- **Terminology consistency**: Technical glossary with 60+ terms
- **Format preservation**: Maintains markdown structure, code blocks, URLs
- **Metadata tracking**: Translation quality, status, and timestamps

### ✅ Workflow Management
- **Draft system**: New translations marked as drafts for review
- **State tracking**: Single `translation_state` field with values: `draft`, `current`, `needs_review`, `outdated`, `approved`, `missing`
- **Change detection**: Content hashing to detect source updates

### ✅ Automation
- **Manual runs**: `pnpm translate` locally; CI does not translate
- **Rate limiting**: Respects API limits with delays
- **Error handling**: Retry logic and comprehensive error reporting

## Usage

### Local Commands

```bash
# Translate specific collections
pnpm translate articles
pnpm translate projects
pnpm translate all

# Translate single file
pnpm translate single content/articles/my-post.md

# Translate changed files
pnpm translate changed content/articles/post1.md content/projects/project1.md

# Force retranslation (ignores current status)
pnpm translate articles --force
pnpm translate all --force

# Publish translations (remove draft flag)
pnpm translate publish articles my-post.md
pnpm translate publish projects my-project.md

# Check translation status
pnpm translate list
pnpm translate list articles
pnpm translate status
```

### Translation Workflow

1. **Create/Update English Content**
   - Write content in `content/articles/` or `content/projects/`
   - Commit changes normally

2. **Translate locally**
   - Run `pnpm translate single <file>` (or `pnpm translate all`)
   - Draft translations are written under `content/*/fr/`

3. **Review Process**
   - Review translations in dev/preview mode
   - Drafts are hidden in production
   - Make corrections if needed

4. **Publish Translations**
   - Use `pnpm translate publish <collection> <filename>`
   - Removes draft flag and marks as approved
   - Translation becomes visible in production

## Configuration

### Environment Variables

```bash
# Required for translation
MISTRAL_API_KEY=your_mistral_api_key_here

# Optional metadata
TRANSLATOR_NAME="Your Name"
REVIEWER_NAME="Reviewer Name"
```

### Translation Context

Edit `scripts/translation-context.json` to:
- Add technical terms to the glossary
- Update domain context
- Modify translation rules
- Add terms to preserve as-is

## Translation Metadata

Each French translation includes metadata in frontmatter:

```yaml
---
title: "Titre traduit"
description: "Description traduite"
# ... other content fields ...

# Translation metadata
original_slug: original-post-slug
source_content_hash: abc123...
draft: true  # Hidden in production until published
---
```

## Best Practices

### Content Creation
1. Write clear, well-structured English content
2. Use consistent technical terminology
3. Include proper frontmatter metadata
4. Test content in dev mode before publishing

### Translation Management
1. Review all AI translations before publishing
2. Update the technical glossary regularly
3. Use force translation sparingly (API costs)
4. Monitor translation status regularly

## Troubleshooting

### Common Issues

**Translation not updated**
- CI does not translate. Run `pnpm translate` locally.
- Check if files are in correct paths (`content/articles/`, `content/projects/`)
- Check `MISTRAL_API_KEY` is set in the local environment

**API errors**
- Verify API key is valid and has credits (`402` means the Mistral account needs payment)
- Check rate limiting (2-second delays between calls)

**TypeScript errors**
- Run `pnpm install` to ensure dependencies are installed
- Check Node.js version (requires Node 18+)
- Verify TypeScript configuration

**Missing translations**
- Check if source files have proper frontmatter
- Verify content collections are configured correctly
- Run `pnpm translate list` to see status

### Getting Help

1. Run translation commands locally for debugging
2. Review translation context and glossary
3. Test with single files before batch operations

## API Costs

- **Model**: Codestral (Mistral AI)
- **Rate limiting**: 2 seconds between calls
- **Typical cost**: ~$0.01-0.05 per article
- **Optimization**: Only translates changed content

## Security

- API keys stay in the local environment (`.env`, see `.env.example`), never in git
- No sensitive data in translation prompts
- Rate limiting prevents API abuse
