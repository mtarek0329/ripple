-- db/schema.placeholder.sql — Database schema (Not Implemented)
--
-- Placeholder for the PostgreSQL 16 schema described in requirements.md §8.
-- All table definitions are commented TODOs. Nothing here should run yet.

-- TABLE: semesters
-- id UUID PRIMARY KEY,
-- term VARCHAR NOT NULL,
-- start_date DATE NOT NULL,
-- end_date DATE NOT NULL

-- TABLE: departments
-- id UUID PRIMARY KEY,
-- name VARCHAR NOT NULL,
-- code VARCHAR NOT NULL UNIQUE

-- TABLE: instructors
-- id UUID PRIMARY KEY,
-- name VARCHAR NOT NULL,
-- email VARCHAR NOT NULL UNIQUE,
-- department_id UUID REFERENCES departments(id)

-- TABLE: rooms
-- id UUID PRIMARY KEY,
-- name VARCHAR NOT NULL,
-- code VARCHAR NOT NULL UNIQUE,
-- capacity INTEGER NOT NULL,
-- type VARCHAR NOT NULL, -- LECTURE_HALL, LAB, TUTORIAL_ROOM, EXAM_HALL
-- department_id UUID REFERENCES departments(id)

-- TABLE: courses
-- id UUID PRIMARY KEY,
-- code VARCHAR NOT NULL,
-- name VARCHAR NOT NULL,
-- credits INTEGER NOT NULL,
-- department_id UUID REFERENCES departments(id),
-- required_for_program BOOLEAN NOT NULL DEFAULT FALSE

-- TABLE: sections
-- id UUID PRIMARY KEY,
-- course_id UUID REFERENCES courses(id),
-- component_type VARCHAR NOT NULL, -- LECTURE, LAB, TUTORIAL, EXAM
-- section_code VARCHAR NOT NULL,
-- capacity INTEGER NOT NULL,
-- timetable_version INTEGER NOT NULL

-- TABLE: meetings
-- id UUID PRIMARY KEY,
-- section_id UUID REFERENCES sections(id),
-- day_of_week INTEGER NOT NULL, -- 1=Mon ... 5=Fri
-- start_time TIME NOT NULL,
-- end_time TIME NOT NULL,
-- room_id UUID REFERENCES rooms(id),
-- instructor_id UUID REFERENCES instructors(id),
-- week_mask BITSTRING -- for irregular patterns

-- TABLE: enrollments
-- id UUID PRIMARY KEY,
-- student_id UUID REFERENCES students(id),
-- section_id UUID REFERENCES sections(id)

-- TABLE: students
-- id UUID PRIMARY KEY,
-- name VARCHAR NOT NULL,
-- program_id UUID REFERENCES programs(id),
-- credits_completed INTEGER NOT NULL DEFAULT 0,
-- credits_remaining INTEGER NOT NULL DEFAULT 0,
-- expected_graduation_term VARCHAR

-- TABLE: conflicts
-- id UUID PRIMARY KEY,
-- type VARCHAR NOT NULL, -- per requirements §5.1
-- status VARCHAR NOT NULL, -- DETECTED, ANALYSING, PROPOSALS_READY, APPROVED, APPLIED, DISMISSED, STALE
-- department_id UUID REFERENCES departments(id),
-- timetable_version INTEGER NOT NULL,
-- detected_at TIMESTAMP NOT NULL,
-- severity_class VARCHAR NOT NULL -- LOW, MEDIUM, HIGH, CRITICAL

-- TABLE: candidates
-- id UUID PRIMARY KEY,
-- conflict_id UUID REFERENCES conflicts(id),
-- rank INTEGER NOT NULL,
-- status VARCHAR NOT NULL, -- VALID, INVALID, PENDING

-- TABLE: changes
-- id UUID PRIMARY KEY,
-- candidate_id UUID REFERENCES candidates(id),
-- change_type VARCHAR NOT NULL,
-- target_id UUID NOT NULL,
-- before JSONB,
-- after JSONB

-- TABLE: blast_radius_reports
-- id UUID PRIMARY KEY,
-- candidate_id UUID REFERENCES candidates(id),
-- timetable_version INTEGER NOT NULL,
-- total_severity FLOAT NOT NULL,
-- severity_band VARCHAR NOT NULL,
-- affected_count INTEGER NOT NULL,
-- stranded_count INTEGER NOT NULL,
-- remediable_count INTEGER NOT NULL,
-- max_depth_reached INTEGER NOT NULL,
-- truncated BOOLEAN NOT NULL DEFAULT FALSE,
-- config JSONB NOT NULL -- stored for reproducibility

-- TABLE: affected_students
-- id UUID PRIMARY KEY,
-- report_id UUID REFERENCES blast_radius_reports(id),
-- student_id UUID REFERENCES students(id),
-- depth INTEGER NOT NULL,
-- status VARCHAR NOT NULL, -- REMEDIABLE, STRANDED
-- severity FLOAT NOT NULL,
-- reasons JSONB

-- TABLE: audit_log
-- id BIGSERIAL PRIMARY KEY,
-- actor_id UUID NOT NULL,
-- role VARCHAR NOT NULL,
-- action VARCHAR NOT NULL,
-- entity_type VARCHAR NOT NULL,
-- entity_id UUID,
-- before JSONB,
-- after JSONB,
-- reason TEXT,
-- timetable_version INTEGER,
-- created_at TIMESTAMP NOT NULL DEFAULT NOW(),
-- prev_hash VARCHAR NOT NULL,
-- hash VARCHAR NOT NULL -- tamper-evident hash chain