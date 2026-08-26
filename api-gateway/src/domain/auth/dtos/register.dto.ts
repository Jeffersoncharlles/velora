import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsOptional, IsString, MinLength } from "class-validator";

export class RegisterDto {
  @ApiProperty({ description: 'User email', example: 'user@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ description: 'User password', example: 'password123' })
  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters long' })
  password!: string;
  @ApiProperty({ description: 'User first name', example: 'John' })
  @IsString()
  firstName!: string;
  @ApiProperty({ description: 'User last name', example: 'Doe' }) 
  @IsString()
  lastName!: string;

  @IsOptional()
  @IsString()
  @ApiProperty({ description: 'User role', example: 'user' })
  role!: string;
}
