import { JwtAuthGuard } from "@/auth/guards/auth.guard";
import { AuthService } from "@/auth/services/auth.service";


describe('JwtAuthGuard', () => {
  it('should be defined', () => {
    expect(new JwtAuthGuard(new AuthService())).toBeDefined();
  });
});
