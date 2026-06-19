import "reflect-metadata";
import { DataSource } from "typeorm";
import { Sumario } from "./entities/Sumario";
// 1. Importa tu entidad aquí
import { EscritoGuardado } from "./entities/Escritoguardado"; 

export const AppDataSource = new DataSource({
  type: "sqlite",
  database: "data.db",
  synchronize: true,
  // 2. Agrégala al array de entidades
  entities: [Sumario, EscritoGuardado], 
});

let inicializada = false;

export async function getDataSource() {
  if (!inicializada) {
    await AppDataSource.initialize();
    inicializada = true;
    console.log("Base de datos TypeORM lista");
  }
  return AppDataSource;
}