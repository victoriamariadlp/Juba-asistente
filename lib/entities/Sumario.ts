import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from "typeorm";

@Entity()
export class Sumario {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column()
  codigoJuba!: string;

  @Column()
  materia!: string;

  @Column()
  voces!: string;

  @Column("text")
  textoSumario!: string;

  @Column()
  citaScba!: string;

  @Column()
  caratula!: string;

  @Column()
  magistrados!: string;

  @Column()
  tribunalOrigen!: string;

  @Column()
  estado!: string;

  @CreateDateColumn()
  fechaAccion!: Date;
}