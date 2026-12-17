import { Logger } from '@nestjs/common';

// Keep test output readable — application logs are asserted via behaviour, not stdout.
Logger.overrideLogger(['error']);
