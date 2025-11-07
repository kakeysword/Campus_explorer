/**
 *  Represents a room object that has the following properties:
 * fullname : string
 * shortname : string
 * number : string
 * name : string
 * address : string
 * lat : number
 * lon : number
 * seats : number
 * type : string
 * furniture : string
 * href : string
 */
export default class Room {
	private fullname: string;
	private shortname: string;
	private number: string;
	private name: string;
	private address: string;
	private lat: number;
	private lon: number;
	private seats: number;
	private type: string;
	private furniture: string;
	private href: string;

	public constructor(
		fullname: string,
		shortname: string,
		number: string,
		name: string,
		address: string,
		lat: number,
		lon: number,
		seats: number,
		type: string,
		furniture: string,
		href: string
	) {
		this.fullname = fullname;
		this.shortname = shortname;
		this.number = number;
		this.name = name;
		this.address = address;
		this.lat = lat;
		this.lon = lon;
		this.seats = seats;
		this.type = type;
		this.furniture = furniture;
		this.href = href;
	}

	// Return room as JSON format with all keys and values
	public roomJSONGetter(): any {
		return {
			fullname: this.fullname,
			shortname: this.shortname,
			number: this.number,
			name: this.name,
			address: this.address,
			lat: this.lat,
			lon: this.lon,
			seats: this.seats,
			type: this.type,
			furniture: this.furniture,
			href: this.href,
		};
	}
	// Helper that returns a Room object given partial building and room information
	// @param buildingInfo:Map<string, any>
	// @param roomInfo:Map<string, any>
	public static mapToRoomKeys(buildingInfo: Map<string, any>, roomInfo: Map<string, any>): Room {
		return new Room(
			buildingInfo.get("fullname"),
			buildingInfo.get("shortname"),
			roomInfo.get("number"),
			roomInfo.get("name"),
			buildingInfo.get("address"),
			Number(buildingInfo.get("lat")),
			Number(buildingInfo.get("lon")),
			Number(roomInfo.get("seats")),
			roomInfo.get("type"),
			roomInfo.get("furniture"),
			roomInfo.get("href")
		);
	}
}
