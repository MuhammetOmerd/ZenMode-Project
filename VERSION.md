# ZenTeam Version Control

## Current Version: 0.1.0-alpha

## Semantic Versioning

Format: `MAJOR.MINOR.PATCH[-PHASE]`

- **MAJOR**: Breaking changes, major feature additions
- **MINOR**: New features, non-breaking changes
- **PATCH**: Bug fixes, small improvements
- **PHASE**: alpha, beta, rc (release candidate)

---

## Version History

### v0.1.0-alpha (2026-01-29)

**Initial Project Skeleton**

#### Features

- ✅ Project structure created
- ✅ Docker Compose setup (PostgreSQL, Redis, Backend, Frontend, Celery)
- ✅ FastAPI backend with auto-discovery pattern
- ✅ Next.js 14 frontend with App Router
- ✅ Basic authentication (register, login, me)
- ✅ Database models (User, Team, Task, DailyReport, Reward)
- ✅ Placeholder API routes for all modules
- ✅ Placeholder pages for all modules

#### Known Limitations

- Forms not connected to API
- AI integration not implemented
- No database migrations run yet

---

## Upcoming Versions

### v0.2.0-alpha (Planned)

**Auth & Teams Complete**

- [ ] Login/Register form validation
- [ ] Teams CRUD operations
- [ ] Protected routes
- [ ] First Alembic migration

### v0.3.0-alpha (Planned)

**Onboarding & Basic Tasks**

- [ ] Onboarding wizard
- [ ] Task CRUD
- [ ] Basic AI integration (OpenAI)

### v0.4.0-beta (Planned)

**AI Features**

- [ ] Task skill matching
- [ ] Daily report AI analysis
- [ ] Profile generation

### v0.5.0-beta (Planned)

**Gamification**

- [ ] Rewards system
- [ ] Badges
- [ ] Leaderboard

### v1.0.0 (Target)

**Production Ready**

- [ ] All modules complete
- [ ] Full test coverage
- [ ] Production Docker config
- [ ] Documentation complete

---

## Change Management

### Making Changes

1. Create feature branch from `main`
2. Develop and test locally
3. Update this file with version bump
4. Create PR with detailed description
5. Merge after review

### Version Bump Commands

```bash
# In package.json and any version files
npm version patch  # 0.1.0 -> 0.1.1
npm version minor  # 0.1.1 -> 0.2.0
npm version major  # 0.2.0 -> 1.0.0
```

---

## Dependencies Version Lock

### Backend (Python)

- FastAPI: 0.109.0
- SQLAlchemy: 2.0.25
- Pydantic: 2.5.3
- OpenAI: 1.10.0

### Frontend (Node.js)

- Next.js: 14.1.0
- React: 18.x
- TailwindCSS: 3.3.0
- Zustand: 4.4.7

### Infrastructure

- PostgreSQL: 15
- Redis: 7
- Node: 20
- Python: 3.11

---

## Release Notes Template

```markdown
## v[X.Y.Z] - YYYY-MM-DD

### Added
- New feature 1
- New feature 2

### Changed
- Updated component X

### Fixed
- Bug fix 1

### Removed
- Deprecated feature

### Security
- Security update

### Breaking Changes
- Migration required for X
```
