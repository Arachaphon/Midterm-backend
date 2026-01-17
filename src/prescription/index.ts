import { Hono } from "hono";
import * as z from 'zod'
import { zValidator } from "@hono/zod-validator";
import db from "../db/index";

const prescriptionRoutes = new Hono()

// กำหนด Type ตามโจทย์
type Prescription = {
    PrescriptionID: number
    Date: string
    MedicineName: string
    Dosage: string
    Note: string
}

prescriptionRoutes.get('/', async (c) => {
    const sql = 'SELECT * FROM Prescription'
    const stmt = db.prepare<[], Prescription>(sql)
    const prescriptions: Prescription[] = stmt.all()

    return c.json({ 
        message: 'list of prescriptions', 
        data: prescriptions
    })
})

prescriptionRoutes.get('/:id', (c) => {
    const {id} = c.req.param()
    let sql = 'SELECT * FROM Prescription WHERE PrescriptionID = @id'
    let stmt = db.prepare<{id:string},Prescription>(sql)
    let prescription = stmt.get({id:id})
    if (!prescription) {
        return c.json({ message: 'Prescription not found'},404)
    }
    return c.json({ 
        message : `Prescription details for ID: ${id}`,
        data : prescription 
    });
} )


const createPrescriptionSchema = z.object({
    Date: z.string("กรุณากรอกวันที่"),
    MedicineName: z.string("กรุณากรอกชื่อยา"),
    Dosage: z.string("กรุณากรอกปริมาณที่ต้องทาน"),
    Note: z.string().optional().default(""),
})

prescriptionRoutes.post('/', 
    zValidator('json',createPrescriptionSchema, (result,c) =>{
        if (!result.success){
            return c.json({
                message: 'Validation Failed',
                errors : result.error.issues},400)
        }
    } )
    , async (c) => {
        const body = await c.req.json()
        let sql = `INSERT INTO Prescription
        (Date,MedicineName,Dosage,Note)
        VALUES(@Date,@MedicineName,@Dosage,@Note);
        `
        let stmt = db.prepare<Omit<Prescription,"PrescriptionID">,Prescription>(sql)
        let result = stmt.run(body)

        if(result.changes === 0) {
            return c.json({message: 'Failed to create prescription'},500)
        }
        let lastRowid = result.lastInsertRowid as number
        let sql2 = 'SELECT * FROM Prescription WHERE PrescriptionID = ?'
        let stmt2 = db.prepare<[number],Prescription>(sql2)
        let newPrescription = stmt2.get(lastRowid)
        return c.json({message: 'Prescription created', data: newPrescription},201)
} )

const updatePrescriptionSchema = z.object({
    Date: z.string("กรุณากรอกวันที่"),
    MedicineName: z.string("กรุณากรอกชื่อยา"),
    Dosage: z.string("กรุณากรอกปริมาณที่ต้องทาน"),
    Note: z.string().optional().default(""),
})

prescriptionRoutes.put('/:id',
    zValidator("json",updatePrescriptionSchema,(result,c) => {
        if(!result.success){
            return c.json(
                {message: 'Validation Failed',
                errors : result.error.issues},400)
        }
    }),async (c) => {
        const{ id } = c.req.param()
        const body = await c.req.json()
        let sql = 'SELECT * FROM Prescription WHERE PrescriptionID = @id'
        let stmt = db.prepare<{id:string},Prescription>(sql)
        let prescription = stmt.get({id:id})
        if (!prescription) {
            return c.json({message : 'Prescription not found'},404)
        }
        let update = `UPDATE Prescription
            SET Date = @Date, 
                MedicineName = @MedicineName, 
                Dosage = @Dosage, 
                Note = @Note 
                WHERE PrescriptionID = @id `
        let updateStmt = db.prepare<{id: string; Date:string; MedicineName:string; Dosage:string; Note:string}>(update);
        let result = updateStmt.run({id, Date:body.Date, MedicineName:body.MedicineName, Dosage:body.Dosage, Note:body.Note})
        
        if (result.changes === 0) {
            return c.json({message:"Failed to update prescription"},500)
        }

        let select = "SELECT * FROM Prescription WHERE PrescriptionID = ?"
        let selectStmt = db.prepare<[string],Prescription>(select)
        let updated = selectStmt.get(id)

        return c.json({message:"Prescription Update", data: updated},200)
    }
)

const pathPrescriptionSchema = z.object({
    Date: z.string("กรุณากรอกวันที่").optional(),
    MedicineName: z.string("กรุณากรอกชื่อยา").optional(),
    Dosage: z.string("กรุณากรอกปริมาณที่ต้องทาน").optional(),
    Note: z.string().optional().default(""),
})

prescriptionRoutes.patch("/:id",
    zValidator("json",pathPrescriptionSchema,(result,c) => {
        if(!result.success){
            return c.json(
                {message: 'Validation Failed',
                errors : result.error.issues},400)}
    }),async(c) => {
        const{ id } = c.req.param()
        const body = await c.req.json()
        let sql = 'SELECT * FROM Prescription WHERE PrescriptionID = @id'
        let stmt = db.prepare<{id:string},Prescription>(sql)
        let prescription = stmt.get({id:id})
        if (!prescription) {
            return c.json({message : 'Prescription not found'},404)
        }
        const update = []
        const params: any = {id};
        if (body.Date !== undefined) {
            update.push("Date = @Date");
            params.Date = body.Date;
        }
        if (body.MedicineName !== undefined) {
            update.push("MedicineName = @MedicineName");
            params.MedicineName = body.MedicineName;
        }
        if (body.Dosage !== undefined) {
            update.push("Dosage = @Dosage");
            params.Dosage = body.Dosage;
        }
        if (body.Note !== undefined) {
            update.push("Note = @Note");
            params.Note = body.Note;
        }

        if (update.length === 0) {
            return c.json({ message: "ไม่มีข้อมูลที่ต้องการอัปเดต" }, 400);
        }
        const updatesql = `UPDATE Prescription SET ${update.join(", ")} WHERE PrescriptionID = @id`
        const stmt2 = db.prepare(updatesql)
        const result = stmt2.run(params);
        if (result.changes === 0) {
            return c.json({ message: "Failed to update prescription" }, 500);
        }

        const updated = db.prepare("SELECT * FROM Prescription WHERE PrescriptionID = ?").get(id);
        return c.json({ message: "Prescription updated", data: updated }, 200);
    }
)

prescriptionRoutes.delete('/:id', async (c) => {
    const {id} = c.req.param()

    let sql = 'SELECT * FROM Prescription WHERE PrescriptionID = @id'
    let stmt = db.prepare<{id:string},Prescription>(sql)
    let prescription = stmt.get({id:id})

    if (!prescription) {
        return c.json({message : 'Prescription not found'},404)
    }

    const deletePrescription = `DELETE FROM Prescription WHERE PrescriptionID = @id`
    const deleteStmt = db.prepare<{id:string}>(deletePrescription)
    deleteStmt.run({id})

    return c.json({message: 'Delete Prescription'},200)
})
export default prescriptionRoutes