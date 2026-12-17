import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; message: string };

/**
 * Validates an untrusted WebSocket payload against a class-validator DTO.
 * Unknown properties are stripped (whitelist) to keep relayed data minimal.
 */
export function validatePayload<T extends object>(
  dto: new () => T,
  payload: unknown,
): ValidationResult<T> {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, message: 'Payload must be an object' };
  }
  const instance = plainToInstance(dto, payload);
  const errors = validateSync(instance, { whitelist: true, forbidUnknownValues: true });
  if (errors.length > 0) {
    const message = errors
      .flatMap((e) =>
        e.constraints
          ? Object.values(e.constraints)
          : (e.children ?? []).flatMap((c) => Object.values(c.constraints ?? {})),
      )
      .join('; ');
    return { ok: false, message: message || 'Invalid payload' };
  }
  return { ok: true, value: instance };
}
