# The Book of Becoming — Core Product Design

This document preserves the product's non-negotiable direction. Implementation details may evolve, but changes that weaken these pillars require an explicit design decision rather than accidental drift.

## Core premise

The player possesses the Book of Becoming: anything the player intentionally writes into it becomes real immediately. This is an open-ended reality-manipulation sandbox, not a conventional RPG whose magic item is constrained by a predefined spell list.

## Book capabilities

The Book can manifest, alter, or remove living beings, non-living objects, abilities, traits, places, environments, histories, laws of existence, and entirely new realities. Its scope is not limited to a predefined category of content.

The Book interprets the player's intended meaning reasonably; it does not maliciously twist wishes. If an inscription is genuinely ambiguous in a consequential way, the narrator should ask a concise clarification rather than inventing a harmful interpretation.

The Book has no built-in mana cost, material cost, cooldown, charge count, level requirement, resistance roll, backlash, corruption, or arbitrary power ceiling. Its own rules and capabilities can also be changed by inscription. Player level and ordinary RPG progression never limit what the Book can do.

## Persistence and created life

Manifested creations persist until the player explicitly modifies or removes them, or another explicit reality change supersedes them. New instructions override older conflicting instructions only within the scope the new inscription actually addresses.

Created living beings are autonomous individuals, not props. They can have identities, personalities, memories, emotions, motivations, relationships, abilities, and goals. They continue to exist and act independently of whether the player is currently observing them.

Temporal changes are possible. The default is to create or change the present; an explicit inscription referring to the past may rewrite history and its consequences.

## World and player freedom

The default starting world is ordinary and contemporary unless the player chooses otherwise. There is no mandatory main quest, predetermined villain, prophecy, or pre-existing fantasy power system. The player can pursue ordinary life, exploration, relationships, conflict, world-building, or any other direction. The Book is central to the premise but does not have to be used in every scene.

## Role of the RPG engine

The script owns persistent, validated mechanical state. The language model is the narrator and intent interpreter, but it is not trusted as the authoritative store of numbers or state transitions.

The intended long-term flow is:

1. Interpret the player's action and any Book inscription without narrowing the Book's fictional power.
2. Represent proposed changes in a structured form.
3. Validate and apply state changes deterministically in the script.
4. Keep a durable record of inscriptions and their resulting reality changes.
5. Narrate the outcome while preserving player agency and the autonomy of created beings.

The engine's validation exists to prevent accidental data corruption, contradictory bookkeeping, and lost continuity. It must not become a fictional restriction on what the Book can accomplish.

## State-domain intent

The `state.rpg` root separates durable data by responsibility:

- `player`: the player character's identity and eventual RPG statistics, attributes, abilities, traits, and progression.
- `world`: places, time, environmental facts, world flags, durable events, and state of the wider setting.
- `entities`: persistent living beings, including NPCs and beings created by the Book.
- `inventory`: carried or owned items and their instance-level metadata. It is not a catalogue of every object in existence.
- `quests`: optional objectives and their progress. It must never imply a mandatory questline.
- `reality`: the inscription/effect ledger for durable Book-created or Book-modified facts, objects, beings, abilities, places, histories, and reality rules.

These are boundaries, not fully implemented sub-schemas. Add detailed fields only when a task defines their behaviour and tests.

## Constraints of the target platform

The design must tolerate a short context window and an unreliable narrator. Persistent script state is the authoritative record; only a compact, relevant snapshot should be passed to the model. The current official guide documents Front Memory as a Required context element with a maximum of 125 tokens, so the eventual renderer must remain within that budget. See `docs/CONTEXT-AND-MEMORY.md` and `docs/AI-DUNGEON-API-CONTRACT.md` for platform behaviour and current verification status.
