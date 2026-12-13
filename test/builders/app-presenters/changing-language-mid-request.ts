import type { LanguageTexts } from '@adapters/presentation/i18n/text-source';
import type { Either } from '@application/common/either';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { Language } from '@domain/settings/language';

/**
 * Fake: a slow request during which the player opens Settings and switches
 * the language (HU06). It switches the texts, then lets the wrapped service
 * answer.
 */
export class ChangingLanguageMidRequest<
  TCommand,
  TResult,
> implements AsyncCommandService<TCommand, TResult> {
  constructor(
    private readonly wrapped: AsyncCommandService<TCommand, TResult>,
    private readonly texts: LanguageTexts,
    private readonly language: Language,
  ) {}

  execute(command: TCommand): Promise<Either<Error, TResult>> {
    this.texts.use(this.language);
    return this.wrapped.execute(command);
  }
}
