// The character rules are private and this repo is public, so they live in Vercel as SAM_PERSONA.
// The editable copy is persona.private.txt on the owner's PC, which git ignores.
import { SMASH_KNOWLEDGE } from "./smash-knowledge.js";
export const PERSONA = process.env.SAM_PERSONA && `${process.env.SAM_PERSONA.trim()}\n\n${SMASH_KNOWLEDGE}`;
