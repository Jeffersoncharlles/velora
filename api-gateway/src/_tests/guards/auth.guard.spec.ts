import { JwtAuthGuard } from "@/guards/auth.guard";
import { AuthService } from "@/domain/auth/services/auth.service";


describe('JwtAuthGuard', () => {
  it('should be defined', () => {
    expect(new JwtAuthGuard(new AuthService())).toBeDefined();
  });
});
