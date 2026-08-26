import { SessionGuard } from "@/auth/guards/session.guard";
import { Reflector } from "@nestjs/core";


describe('SessionGuard', () => {
  it('should be defined', () => {
    expect(new SessionGuard(new Reflector())).toBeDefined();
  });
});
