/**
 * Represents a dataset object that has an id name, the content of the dataset, and the
 * kind which is either Sections or Rooms
 */
export default class Dataset{
	private id:string;
	private content:string;
	private kind:any;

	public constructor(id:string, content:string, kind:any) {
		this.id = id;
		this.content = content;
		this.kind = kind;
	}

	public getter(): Dataset {
		return this;
	}
}
