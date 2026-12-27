/**
 * Embed override of `core/mcp/linearPatternValidator.ts`.
 *
 * Core validates tool output and event payloads with Ajv, which compiles each
 * schema to JavaScript with `new Function`. A host whose Content Security
 * Policy forbids that — every Manifest V3 extension page does, and so may a
 * website — would see every validation fail with an EvalError. There the
 * validator falls back to the SDK's interpreting (`@cfworker/json-schema`)
 * validator, which needs no code generation. Where code generation works,
 * core's own validator, with its bounded-time pattern checks, is used as is.
 */

import type {
  JsonSchemaType,
  JsonSchemaValidator,
} from "@modelcontextprotocol/client";
import { CfWorkerJsonSchemaValidator } from "@modelcontextprotocol/client/validators/cf-worker";
import { LinearPatternJsonSchemaValidator as CompilingValidator } from "@inspector/core/mcp/linearPatternValidator.js";

export {
  PATTERN_EVALUATION_BUDGET,
  SCHEMA_COMPILE_BUDGET,
} from "@inspector/core/mcp/linearPatternValidator.js";

let codeGenerationAllowed: boolean | undefined;

/** Whether this page's CSP lets Ajv compile schemas. Probed once. */
function canGenerateCode(): boolean {
  if (codeGenerationAllowed === undefined) {
    try {
      // A capability probe, not code execution: CSP without 'unsafe-eval'
      // makes the Function constructor throw.
      codeGenerationAllowed = new Function("return true")() === true;
    } catch {
      codeGenerationAllowed = false;
    }
  }
  return codeGenerationAllowed;
}

export class LinearPatternJsonSchemaValidator extends CompilingValidator {
  private interpreting: CfWorkerJsonSchemaValidator | undefined;

  override getValidator<T>(schema: JsonSchemaType): JsonSchemaValidator<T> {
    if (canGenerateCode()) return super.getValidator<T>(schema);
    this.interpreting ??= new CfWorkerJsonSchemaValidator();
    return this.interpreting.getValidator<T>(schema);
  }
}
